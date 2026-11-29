// Local check of the extraction prompt + schema against Bedrock (uses your AWS CLI sign-in):
//   npx tsx backend/scripts/try-extract.ts [image] [modelId]
import { readFileSync } from "node:fs";
import { EXTRACT_SYSTEM_PROMPT, EXTRACT_TOOL_NAME, EXTRACT_USER_PROMPT } from "../src/extract/prompt.js";
import { extractionJsonSchema, normalizeExtraction } from "../src/extract/schema.js";

const image = process.argv[2] ?? "backend/test/fixtures/sample-bill.png";
if (process.argv[3]) process.env.BEDROCK_MODEL_ID = process.argv[3];
process.env.AWS_REGION ??= "ap-southeast-2";
const { callTool, imageBlock, MODEL_ID } = await import("../src/lib/bedrock.js");

const type = image.endsWith(".png") ? "image/png" : image.endsWith(".webp") ? "image/webp" : "image/jpeg";
const t0 = Date.now();
const raw = await callTool({
  system: EXTRACT_SYSTEM_PROMPT,
  content: [imageBlock(readFileSync(image), type), { text: EXTRACT_USER_PROMPT }],
  toolName: EXTRACT_TOOL_NAME,
  schema: extractionJsonSchema as unknown as Record<string, unknown>,
  maxTokens: 3000,
});
console.log(MODEL_ID, `${Date.now() - t0} ms`);
console.log(JSON.stringify(normalizeExtraction(raw), null, 1));
