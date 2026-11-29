import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import { CfnApp, CfnBranch } from "aws-cdk-lib/aws-amplify";
import { CorsHttpMethod, HttpApi, HttpMethod, type CfnStage } from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { AttributeType, BillingMode, Table } from "aws-cdk-lib/aws-dynamodb";
import { Rule } from "aws-cdk-lib/aws-events";
import { SfnStateMachine } from "aws-cdk-lib/aws-events-targets";
import { PolicyStatement, Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Topic } from "aws-cdk-lib/aws-sns";
import { Architecture, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction, type NodejsFunctionProps } from "aws-cdk-lib/aws-lambda-nodejs";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { BlockPublicAccess, Bucket, BucketEncryption, HttpMethods } from "aws-cdk-lib/aws-s3";
import {
  DefinitionBody,
  IntegrationPattern,
  JsonPath,
  StateMachine,
  StateMachineType,
  TaskInput,
  Timeout,
} from "aws-cdk-lib/aws-stepfunctions";
import { LambdaInvoke } from "aws-cdk-lib/aws-stepfunctions-tasks";
import type { Construct } from "constructs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const handlers = path.join(root, "backend/src/handlers");

/**
 * Bedrock models, called through cross-Region inference profiles that stay in AU/APAC.
 * Claude needs the one-time Anthropic use-case form in the Bedrock console; until that is submitted,
 * Amazon Nova 2 Lite (no form needed) does both jobs. Switch with: cdk deploy -c model=claude (or model=nova for Nova Pro)
 */
const MODELS = {
  // Default: read all three real Nov-2026 LESCO web bills correctly (Nova Pro mixed up the history table).
  nova2: { profile: "global.amazon.nova-2-lite-v1:0", foundation: "amazon.nova-2-lite-v1:0" },
  nova: { profile: "apac.amazon.nova-pro-v1:0", foundation: "amazon.nova-pro-v1:0" },
  claude: { profile: "au.anthropic.claude-haiku-4-5-20251001-v1:0", foundation: "anthropic.claude-haiku-4-5-20251001-v1:0" },
} as const;

export class BillSamjhoStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);
    const requested = this.node.tryGetContext("model") as string | undefined;
    const modelChoice: keyof typeof MODELS = requested === "claude" || requested === "nova" ? requested : "nova2";
    const model = MODELS[modelChoice];

    // ---------- storage ----------
    const bucket = new Bucket(this, "Uploads", {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      eventBridgeEnabled: true,
      // Photos are deleted right after extraction; this is the safety net.
      lifecycleRules: [{ expiration: Duration.days(1) }],
      cors: [{ allowedMethods: [HttpMethods.PUT], allowedOrigins: ["*"], allowedHeaders: ["content-type"], maxAge: 3000 }],
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const table = new Table(this, "Bills", {
      partitionKey: { name: "billId", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: "ttl",
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // Slab Guard: meter readings per household cycle (60-day TTL). Alert emails go through one SNS topic,
    // with a per-guard filter policy on each email subscription (the address itself is never stored by us).
    const guards = new Table(this, "Guards", {
      partitionKey: { name: "guardId", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: "ttl",
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const guardTopic = new Topic(this, "GuardAlerts", { displayName: "Bill Samjho" });

    // ---------- hosting: Amplify app with manual (zip) deployments of frontend/dist ----------
    const site = new CfnApp(this, "Site", {
      name: "bill-samjho",
      description: "Bill Samjho frontend",
      platform: "WEB",
      customHeaders: [
        "customHeaders:",
        "  - pattern: '**'",
        "    headers:",
        "      - key: Strict-Transport-Security",
        "        value: max-age=31536000; includeSubDomains",
        "      - key: X-Content-Type-Options",
        "        value: nosniff",
        "      - key: Referrer-Policy",
        "        value: strict-origin-when-cross-origin",
        "      - key: X-Frame-Options",
        "        value: DENY",
      ].join("\n"),
    });
    const branch = new CfnBranch(this, "SiteMain", { appId: site.attrAppId, branchName: "main", stage: "PRODUCTION" });
    const appUrl = `https://${branch.branchName}.${site.attrDefaultDomain}`;

    // ---------- functions ----------
    const fn = (name: string, file: string, handler: string, extra: Partial<NodejsFunctionProps> = {}) =>
      new NodejsFunction(this, name, {
        entry: path.join(handlers, file),
        handler,
        runtime: Runtime.NODEJS_22_X,
        architecture: Architecture.ARM_64,
        memorySize: 512,
        timeout: Duration.seconds(30),
        projectRoot: root,
        depsLockFilePath: path.join(root, "package-lock.json"),
        bundling: { externalModules: [], minify: true, sourceMap: true, target: "node22" },
        environment: {
          TABLE_NAME: table.tableName,
          BUCKET_NAME: bucket.bucketName,
          BEDROCK_MODEL_ID: model.profile,
          NODE_OPTIONS: "--enable-source-maps",
        },
        logGroup: new LogGroup(this, `${name}Logs`, { retention: RetentionDays.ONE_WEEK, removalPolicy: RemovalPolicy.DESTROY }),
        ...extra,
      });

    const extractFn = fn("ExtractFn", "steps.ts", "extract", { timeout: Duration.seconds(90), memorySize: 1024 });
    const waitFn = fn("AwaitConfirmationFn", "steps.ts", "awaitConfirmation");
    const auditFn = fn("AuditFn", "steps.ts", "audit");
    const explainFn = fn("ExplainFn", "steps.ts", "explain", { timeout: Duration.seconds(90) });
    const failFn = fn("FailFn", "steps.ts", "fail");
    const apiFn = fn("ApiFn", "api.ts", "handler", { timeout: Duration.seconds(10) });
    const reminderFn = fn("GuardReminderFn", "reminder.ts", "handler");

    // ---------- Slab Guard wiring ----------
    const schedulerRole = new Role(this, "GuardSchedulerRole", { assumedBy: new ServicePrincipal("scheduler.amazonaws.com") });
    reminderFn.grantInvoke(schedulerRole);
    for (const f of [apiFn, reminderFn]) {
      guards.grantReadWriteData(f);
      guardTopic.grantPublish(f);
      f.addEnvironment("GUARDS_TABLE", guards.tableName);
      f.addEnvironment("GUARD_TOPIC_ARN", guardTopic.topicArn);
      f.addEnvironment("APP_URL", appUrl);
    }
    apiFn.addEnvironment("REMINDER_FN_ARN", reminderFn.functionArn);
    apiFn.addEnvironment("SCHEDULER_ROLE_ARN", schedulerRole.roleArn);
    apiFn.addToRolePolicy(new PolicyStatement({ actions: ["sns:Subscribe"], resources: [guardTopic.topicArn] }));
    apiFn.addToRolePolicy(
      new PolicyStatement({
        actions: ["scheduler:CreateSchedule"],
        resources: [`arn:aws:scheduler:${this.region}:${this.account}:schedule/default/bs-guard-*`],
      }),
    );
    schedulerRole.grantPassRole(apiFn.grantPrincipal);

    for (const f of [extractFn, waitFn, auditFn, explainFn, failFn, apiFn]) table.grantReadWriteData(f);
    bucket.grantRead(extractFn);
    bucket.grantDelete(extractFn);
    bucket.grantPut(apiFn);

    const invokeModel = new PolicyStatement({
      actions: ["bedrock:InvokeModel"],
      resources: Object.values(MODELS).flatMap((m) => [
        `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/${m.profile}`,
        // A cross-Region profile routes each request to the foundation model in one of its Regions
        // (global profiles use the Region-less ARN).
        `arn:aws:bedrock:*::foundation-model/${m.foundation}`,
        `arn:aws:bedrock:::foundation-model/${m.foundation}`,
      ]),
    });
    extractFn.addToRolePolicy(invokeModel);
    explainFn.addToRolePolicy(invokeModel);

    // ---------- workflow: extract -> wait for the user -> audit -> explain ----------
    const markFailed = new LambdaInvoke(this, "MarkFailed", {
      lambdaFunction: failFn,
      payloadResponseOnly: true,
      resultPath: JsonPath.DISCARD,
    });
    const retry = { errors: ["Lambda.ServiceException", "Lambda.TooManyRequestsException", "Lambda.SdkClientException"], maxAttempts: 2 };

    const extract = new LambdaInvoke(this, "ExtractBill", {
      lambdaFunction: extractFn,
      payload: TaskInput.fromObject({
        bucket: JsonPath.stringAt("$.detail.bucket.name"),
        key: JsonPath.stringAt("$.detail.object.key"),
      }),
      payloadResponseOnly: true,
      resultPath: "$.bill",
      retryOnServiceExceptions: false,
    })
      .addRetry(retry)
      .addCatch(markFailed, { resultPath: "$.error" });

    const waitForUser = new LambdaInvoke(this, "WaitForConfirmation", {
      lambdaFunction: waitFn,
      integrationPattern: IntegrationPattern.WAIT_FOR_TASK_TOKEN,
      payload: TaskInput.fromObject({
        billId: JsonPath.stringAt("$.bill.billId"),
        taskToken: JsonPath.taskToken,
      }),
      resultPath: "$.confirm",
      taskTimeout: Timeout.duration(Duration.hours(1)),
    }).addCatch(markFailed, { resultPath: "$.error" });

    const audit = new LambdaInvoke(this, "AuditBill", {
      lambdaFunction: auditFn,
      payload: TaskInput.fromObject({
        billId: JsonPath.stringAt("$.bill.billId"),
        confirmed: JsonPath.objectAt("$.confirm.confirmed"),
      }),
      payloadResponseOnly: true,
      resultPath: JsonPath.DISCARD,
      retryOnServiceExceptions: false,
    })
      .addRetry(retry)
      .addCatch(markFailed, { resultPath: "$.error" });

    const explain = new LambdaInvoke(this, "ExplainBill", {
      lambdaFunction: explainFn,
      payload: TaskInput.fromObject({ billId: JsonPath.stringAt("$.bill.billId") }),
      payloadResponseOnly: true,
      resultPath: JsonPath.DISCARD,
      retryOnServiceExceptions: false,
    })
      .addRetry(retry)
      .addCatch(markFailed, { resultPath: "$.error" });

    const stateMachine = new StateMachine(this, "BillPipeline", {
      stateMachineType: StateMachineType.STANDARD,
      definitionBody: DefinitionBody.fromChainable(extract.next(waitForUser).next(audit).next(explain)),
      timeout: Duration.hours(2),
    });
    stateMachine.grantTaskResponse(apiFn);

    // S3 "Object Created" under uploads/ starts the workflow (no glue Lambda).
    new Rule(this, "OnUpload", {
      eventPattern: {
        source: ["aws.s3"],
        detailType: ["Object Created"],
        detail: { bucket: { name: [bucket.bucketName] }, object: { key: [{ prefix: "uploads/" }] } },
      },
      targets: [new SfnStateMachine(stateMachine)],
    });

    // ---------- API ----------
    const api = new HttpApi(this, "Api", {
      corsPreflight: {
        allowOrigins: ["*"],
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.OPTIONS],
        allowHeaders: ["content-type"],
        maxAge: Duration.hours(1),
      },
    });
    const integration = new HttpLambdaIntegration("ApiIntegration", apiFn);
    api.addRoutes({ path: "/bills", methods: [HttpMethod.POST], integration });
    api.addRoutes({ path: "/bills/{id}", methods: [HttpMethod.GET], integration });
    api.addRoutes({ path: "/bills/{id}/confirm", methods: [HttpMethod.POST], integration });
    api.addRoutes({ path: "/guards", methods: [HttpMethod.POST], integration });
    api.addRoutes({ path: "/guards/{id}", methods: [HttpMethod.GET], integration });
    api.addRoutes({ path: "/guards/{id}/readings", methods: [HttpMethod.POST], integration });
    // Hackathon guard rails: keep abuse (and Bedrock spend) bounded.
    const stage = api.defaultStage!.node.defaultChild as CfnStage;
    stage.defaultRouteSettings = { throttlingBurstLimit: 20, throttlingRateLimit: 10 };

    new CfnOutput(this, "ApiUrl", { value: api.apiEndpoint });
    new CfnOutput(this, "AppUrl", { value: appUrl });
    new CfnOutput(this, "AmplifyAppId", { value: site.attrAppId });
    new CfnOutput(this, "BedrockModel", { value: model.profile });
    new CfnOutput(this, "BucketName", { value: bucket.bucketName });
    new CfnOutput(this, "TableName", { value: table.tableName });
    new CfnOutput(this, "StateMachineArn", { value: stateMachine.stateMachineArn });
  }
}
