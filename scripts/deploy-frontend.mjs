// Builds the frontend against the deployed API and publishes it to the Amplify app from the CDK stack.
//   node scripts/deploy-frontend.mjs        (needs the AWS CLI signed in, and `npm run deploy` done once)
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputs = JSON.parse(readFileSync(path.join(root, "infra/cdk-outputs.json"), "utf8")).BillSamjho;
const { ApiUrl, AmplifyAppId, AppUrl } = outputs;
const region = "ap-southeast-2";
const aws = (...args) => JSON.parse(execFileSync("aws", [...args, "--region", region, "--output", "json"], { encoding: "utf8" }));
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", cwd: root, shell: process.platform === "win32", ...opts });

console.log(`Building frontend for ${ApiUrl}`);
run("npm", ["run", "build", "-w", "frontend"], { env: { ...process.env, VITE_API_URL: ApiUrl } });

const dist = path.join(root, "frontend/dist");
const zip = path.join(root, "frontend/site.zip");
if (existsSync(zip)) rmSync(zip);
if (process.platform === "win32") {
  // Windows' bsdtar writes forward-slash paths; PowerShell 5.1's Compress-Archive writes backslashes,
  // which Amplify can't serve (every /assets/ file 404s).
  const tar = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
  execFileSync(tar, ["-a", "-c", "-f", zip, ...readdirSync(dist)], { cwd: dist, stdio: "inherit" });
} else {
  execFileSync("zip", ["-qr", zip, "."], { cwd: dist, stdio: "inherit" });
}

const { jobId, zipUploadUrl } = aws("amplify", "create-deployment", "--app-id", AmplifyAppId, "--branch-name", "main");
const put = await fetch(zipUploadUrl, { method: "PUT", headers: { "content-type": "application/zip" }, body: readFileSync(zip) });
if (!put.ok) throw new Error(`Upload failed: ${put.status} ${await put.text()}`);
aws("amplify", "start-deployment", "--app-id", AmplifyAppId, "--branch-name", "main", "--job-id", jobId);
console.log(`Deployment ${jobId} started`);

for (;;) {
  await new Promise((r) => setTimeout(r, 4000));
  const { job } = aws("amplify", "get-job", "--app-id", AmplifyAppId, "--branch-name", "main", "--job-id", jobId);
  const status = job.summary.status;
  process.stdout.write(`  ${status}\n`);
  if (status === "SUCCEED") break;
  if (["FAILED", "CANCELLED"].includes(status)) throw new Error(`Deployment ${status}`);
}
rmSync(zip);
console.log(`Live: ${AppUrl}`);
