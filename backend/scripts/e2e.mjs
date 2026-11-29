// End-to-end check against the deployed stack:
//   node backend/scripts/e2e.mjs [image] [apiUrl]
// Defaults: the synthetic sample bill and ApiUrl from infra/cdk-outputs.json.
import { readFileSync } from "node:fs";
import { extname } from "node:path";

const image = process.argv[2] ?? new URL("../test/fixtures/sample-bill.png", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
const api = (process.argv[3] ?? JSON.parse(readFileSync(new URL("../../infra/cdk-outputs.json", import.meta.url))).BillSamjho.ApiUrl).replace(/\/$/, "");
const contentType = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" }[extname(image).toLowerCase()];

const call = async (path, init) => {
  const res = await fetch(api + path, { ...init, headers: { "content-type": "application/json" } });
  const body = await res.json();
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${path} -> ${res.status}: ${JSON.stringify(body)}`);
  return body;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(billId, statuses, timeoutMs = 120_000) {
  const start = Date.now();
  for (;;) {
    const bill = await call(`/bills/${billId}`);
    if (bill.status === "failed") throw new Error(`Pipeline failed: ${bill.error}`);
    if (statuses.includes(bill.status)) return bill;
    if (Date.now() - start > timeoutMs) throw new Error(`Timed out in status ${bill.status}`);
    await sleep(2000);
  }
}

const t0 = Date.now();
const { billId, uploadUrl } = await call("/bills", { method: "POST", body: JSON.stringify({ contentType }) });
console.log("bill", billId);
const put = await fetch(uploadUrl, { method: "PUT", headers: { "content-type": contentType }, body: readFileSync(image) });
if (!put.ok) throw new Error(`upload failed: ${put.status} ${await put.text()}`);
console.log("uploaded", `${((Date.now() - t0) / 1000).toFixed(1)}s`);

const extracted = await waitFor(billId, ["needs-confirmation"]);
console.log("extracted", `${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(JSON.stringify(extracted.extraction, null, 1));

await call(`/bills/${billId}/confirm`, { method: "POST", body: JSON.stringify({ bill: extracted.extraction }) });
const done = await waitFor(billId, ["done"]);
console.log("done", `${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log("verdict:", done.audit.verdict, "| expected tariff total:", done.audit.expected.total, "| overcharge:", done.audit.overchargeEstimate);
for (const f of done.audit.flags) console.log(` - ${f.severity} ${f.code}: ${f.message}`);
console.log("saving:", JSON.stringify(done.audit.slabSaving && { target: done.audit.slabSaving.targetUnits, savings: done.audit.slabSaving.savings }));
console.log("cliff:", JSON.stringify(done.audit.cliff));
console.log("\nEN:", done.explanation.headlineEn, "\n", done.explanation.summaryEn, "\n", done.explanation.tipEn);
console.log("\nUR:", done.explanation.headlineUr, "\n", done.explanation.summaryUr, "\n", done.explanation.tipUr);
console.log("explanation source:", done.explanation.source);
