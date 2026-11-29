// Extract a bill image locally with Bedrock, then audit it (uses your AWS CLI sign-in):
//   npx tsx backend/scripts/try-audit.ts <image> [modelId]
// Prints only numbers and verdicts, never personal details.
import { readFileSync } from "node:fs";
import { auditBill } from "@bill-samjho/tariff";
import { EXTRACT_SYSTEM_PROMPT, EXTRACT_TOOL_NAME, EXTRACT_USER_PROMPT } from "../src/extract/prompt.js";
import { extractionJsonSchema, normalizeExtraction, toBillInput } from "../src/extract/schema.js";
import { adjustmentsForMonth, tariff } from "../src/lib/tariff.js";

const image = process.argv[2]!;
if (process.argv[3]) process.env.BEDROCK_MODEL_ID = process.argv[3];
process.env.AWS_REGION ??= "ap-southeast-2";
const { callTool, imageBlock, MODEL_ID } = await import("../src/lib/bedrock.js");
const type = image.endsWith(".png") ? "image/png" : "image/jpeg";
const t0 = Date.now();
const raw = await callTool({
  system: EXTRACT_SYSTEM_PROMPT,
  content: [imageBlock(readFileSync(image), type), { text: EXTRACT_USER_PROMPT }],
  toolName: EXTRACT_TOOL_NAME,
  schema: extractionJsonSchema as unknown as Record<string, unknown>,
  maxTokens: 3000,
});
const b = normalizeExtraction(raw);
console.log(`${MODEL_ID} ${Date.now() - t0} ms`);
console.log("month", b.billingMonth, "| tariff", b.tariffCode, "| cat", b.category, "| load", b.sanctionedLoadKw, "| mdi", b.mdiKw, "| units", b.units, "| tou", JSON.stringify(b.tou), "| readings", b.previousReading, b.currentReading);
console.log("history", b.history.map((h) => `${h.month}:${h.units}`).join(" "));
console.log("charges", JSON.stringify(Object.fromEntries(Object.entries(b.charges).filter(([, v]) => v !== null && !(Array.isArray(v) && v.length === 0)))));
console.log("totals", b.currentBill, b.arrears, b.totalPayable, "| notice", JSON.stringify(b.govtNotice), "| uncertain", b.uncertainFields.join(","));
const r = auditBill(toBillInput(b), tariff, adjustmentsForMonth(b.billingMonth));
console.log("AUDIT", r.verdict, "| rebuilt", r.fullBill?.currentBill, "| overcharge", r.overchargeEstimate);
for (const f of r.flags) console.log("  -", f.severity, f.code, f.message.slice(0, 160));
