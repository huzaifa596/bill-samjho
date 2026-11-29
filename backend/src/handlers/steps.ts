import { DeleteObjectCommand, GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { auditBill } from "@bill-samjho/tariff";
import { explainFacts, EXPLAIN_SYSTEM_PROMPT, EXPLAIN_TOOL_NAME, explainJsonSchema, fallbackExplanation, type Explanation } from "../explain/prompt.js";
import { EXTRACT_SYSTEM_PROMPT, EXTRACT_TOOL_NAME, EXTRACT_USER_PROMPT } from "../extract/prompt.js";
import { extractionJsonSchema, normalizeExtraction, toBillInput, type ExtractedBill } from "../extract/schema.js";
import { callTool, imageBlock, MODEL_ID } from "../lib/bedrock.js";
import { getBill, jsonSafe, updateBill } from "../lib/db.js";
import { billIdFromKey, MAX_IMAGE_BYTES } from "../lib/ids.js";
import { adjustmentsForMonth, tariff } from "../lib/tariff.js";

const s3 = new S3Client({});

/** Step 1: read the uploaded photo with Bedrock, store the fields, then delete the photo. */
export async function extract(input: { bucket: string; key: string }) {
  const billId = billIdFromKey(input.key);
  const item = await getBill(billId);
  if (!item) throw new Error(`No bill record for ${billId}.`);
  await updateBill(billId, { status: "extracting" });

  try {
    const obj = await s3.send(new GetObjectCommand({ Bucket: input.bucket, Key: input.key }));
    if ((obj.ContentLength ?? 0) > MAX_IMAGE_BYTES) throw new Error("Photo is too large (max 3.75 MB).");
    const bytes = await obj.Body!.transformToByteArray();

    const raw = await callTool({
      system: EXTRACT_SYSTEM_PROMPT,
      content: [imageBlock(bytes, obj.ContentType ?? "image/jpeg"), { text: EXTRACT_USER_PROMPT }],
      toolName: EXTRACT_TOOL_NAME,
      schema: extractionJsonSchema as unknown as Record<string, unknown>,
      maxTokens: 3000,
    });
    const extraction = normalizeExtraction(raw);
    await updateBill(billId, { extraction, model: MODEL_ID });
    return { billId };
  } finally {
    // Privacy: the photo is only needed for this one read.
    await s3.send(new DeleteObjectCommand({ Bucket: input.bucket, Key: input.key }));
  }
}

/** Step 2: park the workflow until the user confirms the numbers (Step Functions task token). */
export async function awaitConfirmation(input: { billId: string; taskToken: string }) {
  await updateBill(input.billId, { status: "needs-confirmation", taskToken: input.taskToken });
  return {};
}

/** Step 3: recompute and audit the confirmed bill with the tariff engine (plain code, no LLM). */
export async function audit(input: { billId: string; confirmed: ExtractedBill }) {
  const confirmed = normalizeExtraction(input.confirmed);
  const result = auditBill(toBillInput(confirmed), tariff, adjustmentsForMonth(confirmed.billingMonth));
  await updateBill(input.billId, { audit: jsonSafe(result) });
  return { billId: input.billId };
}

/** Step 4: Bedrock turns the engine's facts into simple English and Urdu. Falls back to a template. */
export async function explain(input: { billId: string }) {
  const item = await getBill(input.billId);
  if (!item?.confirmed) throw new Error(`No confirmed bill for ${input.billId}.`);
  const confirmed = normalizeExtraction(item.confirmed);
  const result = auditBill(toBillInput(confirmed), tariff, adjustmentsForMonth(confirmed.billingMonth));

  let explanation: Explanation;
  try {
    const raw = (await callTool({
      system: EXPLAIN_SYSTEM_PROMPT,
      content: [{ text: `FACTS:\n${JSON.stringify(explainFacts(result, confirmed.billingMonth), null, 2)}` }],
      toolName: EXPLAIN_TOOL_NAME,
      schema: explainJsonSchema as unknown as Record<string, unknown>,
      maxTokens: 2000,
    })) as Record<string, unknown>;
    const fallback = fallbackExplanation(result);
    const pick = (k: keyof Omit<Explanation, "source">) =>
      typeof raw[k] === "string" && (raw[k] as string).trim() ? (raw[k] as string).trim().slice(0, 1500) : fallback[k];
    explanation = {
      headlineEn: pick("headlineEn"),
      headlineUr: pick("headlineUr"),
      summaryEn: pick("summaryEn"),
      summaryUr: pick("summaryUr"),
      tipEn: pick("tipEn"),
      tipUr: pick("tipUr"),
      source: "bedrock",
    };
  } catch (err) {
    console.error("explain: Bedrock failed, using fallback", err);
    explanation = fallbackExplanation(result);
  }
  await updateBill(input.billId, { explanation, status: "done" });
  return { billId: input.billId };
}

/** Catch-all: mark the bill failed with a readable message so the UI can say what happened. */
export async function fail(input: { bill?: { billId?: string }; detail?: { object?: { key?: string } }; error?: { Error?: string; Cause?: string } }) {
  let billId = input.bill?.billId;
  if (!billId && input.detail?.object?.key) {
    try {
      billId = billIdFromKey(input.detail.object.key);
    } catch {
      /* unknown key: nothing to mark */
    }
  }
  if (!billId) return {};
  let message = input.error?.Error ?? "Unknown error";
  try {
    const cause = JSON.parse(input.error?.Cause ?? "{}") as { errorMessage?: string };
    if (cause.errorMessage) message = cause.errorMessage;
  } catch {
    /* Cause was not JSON */
  }
  await updateBill(billId, { status: "failed", error: message.slice(0, 300), taskToken: null });
  return {};
}
