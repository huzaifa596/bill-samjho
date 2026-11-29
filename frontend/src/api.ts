import type { AuditResult } from "@bill-samjho/tariff";

export const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export type BillStatus = "awaiting-upload" | "extracting" | "needs-confirmation" | "auditing" | "done" | "failed";

/** Mirrors backend/src/extract/schema.ts ExtractedBill. */
export interface ExtractedBill {
  isElectricityBill: boolean;
  utility: string | null;
  billingMonth: string | null;
  dueDate: string | null;
  tariffCode: string | null;
  category: "protected" | "unprotected" | "lifeline" | null;
  sanctionedLoadKw: number | null;
  phase: "single" | "three" | null;
  previousReading: number | null;
  currentReading: number | null;
  multiplier: number | null;
  units: number | null;
  history: { month: string; units: number }[];
  charges: {
    energy: number | null;
    fixed: number | null;
    fcSurcharge: number | null;
    fca: number | null;
    qta: number | null;
    electricityDuty: number | null;
    gst: number | null;
    incomeTax: number | null;
    tvFee: number | null;
    other: { label: string; amount: number }[];
  };
  currentBill: number | null;
  arrears: number | null;
  totalPayable: number | null;
  uncertainFields: string[];
  notes: string | null;
}

export interface Explanation {
  headlineEn: string;
  headlineUr: string;
  summaryEn: string;
  summaryUr: string;
  tipEn: string;
  tipUr: string;
  source: "bedrock" | "fallback";
}

export interface BillRecord {
  billId: string;
  status: BillStatus;
  extraction?: ExtractedBill;
  confirmed?: ExtractedBill;
  /** Stored as JSON, so the open top slab's `to` is null instead of Infinity. */
  audit?: AuditResult;
  explanation?: Explanation;
  error?: string;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_URL + path, { ...init, headers: { "content-type": "application/json" } });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body;
}

export async function startBill(photo: Blob): Promise<string> {
  const { billId, uploadUrl } = await call<{ billId: string; uploadUrl: string }>("/bills", {
    method: "POST",
    body: JSON.stringify({ contentType: photo.type }),
  });
  const put = await fetch(uploadUrl, { method: "PUT", headers: { "content-type": photo.type }, body: photo });
  if (!put.ok) throw new Error(`Upload failed (${put.status})`);
  return billId;
}

export const getBill = (billId: string) => call<BillRecord>(`/bills/${billId}`);

export const confirmBill = (billId: string, bill: ExtractedBill) =>
  call<{ status: BillStatus }>(`/bills/${billId}/confirm`, { method: "POST", body: JSON.stringify({ bill }) });

/** Polls until the bill reaches one of `statuses` (or fails). */
export async function waitForStatus(billId: string, statuses: BillStatus[], onTick?: (b: BillRecord) => void, timeoutMs = 120_000) {
  const start = Date.now();
  for (;;) {
    const bill = await getBill(billId);
    onTick?.(bill);
    if (bill.status === "failed") throw new Error(bill.error ?? "Processing failed");
    if (statuses.includes(bill.status)) return bill;
    if (Date.now() - start > timeoutMs) throw new Error("This is taking too long. Please try again.");
    await new Promise((r) => setTimeout(r, 1500));
  }
}
