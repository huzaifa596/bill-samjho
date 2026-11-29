import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { SFNClient, SendTaskSuccessCommand } from "@aws-sdk/client-sfn";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { normalizeExtraction, toBillInput, ValidationError } from "../extract/schema.js";
import { addReading, createGuard, evaluate, getGuard, publicGuard } from "../guard/guards.js";
import { doc, getBill, TABLE, ttlFromNow, updateBill } from "../lib/db.js";
import { isBillId, UPLOAD_TYPES } from "../lib/ids.js";

const s3 = new S3Client({});
const sfn = new SFNClient({});
const BUCKET = process.env.BUCKET_NAME ?? "";

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

function parseBody(event: APIGatewayProxyEventV2): Record<string, unknown> {
  if (!event.body) return {};
  const text = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  if (text.length > 100_000) throw new ValidationError("Request body too large.");
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    throw new ValidationError("Request body is not valid JSON.");
  }
}

/** POST /bills: create a bill and return a short-lived upload URL for the photo. */
async function createBill(event: APIGatewayProxyEventV2) {
  const { contentType } = parseBody(event);
  const ext = typeof contentType === "string" ? UPLOAD_TYPES[contentType] : undefined;
  if (!ext) throw new ValidationError("contentType must be image/jpeg, image/png or image/webp.");

  const billId = randomUUID();
  const key = `uploads/${billId}.${ext}`;
  const now = new Date().toISOString();
  await doc.send(
    new PutCommand({
      TableName: TABLE,
      Item: { billId, status: "awaiting-upload", createdAt: now, updatedAt: now, ttl: ttlFromNow() },
      ConditionExpression: "attribute_not_exists(billId)",
    }),
  );
  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType as string }),
    { expiresIn: 300 },
  );
  return json(201, { billId, uploadUrl, contentType });
}

/** GET /bills/{id}: current status and results. The task token never leaves the backend. */
async function readBill(billId: string) {
  const item = await getBill(billId);
  if (!item) return json(404, { error: "Bill not found or expired." });
  const { taskToken: _token, ttl: _ttl, ...publicItem } = item;
  return json(200, publicItem);
}

/** POST /bills/{id}/confirm: the user's checked numbers resume the paused Step Functions workflow. */
async function confirmBill(billId: string, event: APIGatewayProxyEventV2) {
  const item = await getBill(billId);
  if (!item) return json(404, { error: "Bill not found or expired." });
  if (item.status !== "needs-confirmation" || typeof item.taskToken !== "string") {
    return json(409, { error: `Bill is ${item.status}, not waiting for confirmation.` });
  }
  const confirmed = normalizeExtraction(parseBody(event).bill);
  toBillInput(confirmed); // throws ValidationError if the engine can't use it

  await sfn.send(new SendTaskSuccessCommand({ taskToken: item.taskToken, output: JSON.stringify({ confirmed }) }));
  await updateBill(billId, { status: "auditing", confirmed, taskToken: null });
  return json(202, { billId, status: "auditing" });
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  try {
    const route = event.routeKey;
    const id = event.pathParameters?.id;
    if (route === "POST /bills") return await createBill(event);
    if (id !== undefined && !isBillId(id)) return json(400, { error: "Invalid bill id." });
    if (route === "GET /bills/{id}") return await readBill(id!);
    if (route === "POST /bills/{id}/confirm") return await confirmBill(id!, event);
    if (route === "POST /guards") return json(201, await createGuard(parseBody(event)));
    if (route === "GET /guards/{id}") {
      const g = await getGuard(id!);
      return g ? json(200, { guard: publicGuard(g), ...evaluate(g) }) : json(404, { error: "Slab Guard not found or expired." });
    }
    if (route === "POST /guards/{id}/readings") {
      const r = await addReading(id!, parseBody(event));
      return r ? json(200, r) : json(404, { error: "Slab Guard not found or expired." });
    }
    return json(404, { error: "Not found." });
  } catch (err) {
    if (err instanceof ValidationError) return json(400, { error: err.message });
    console.error(err);
    return json(500, { error: "Something went wrong. Please try again." });
  }
}
