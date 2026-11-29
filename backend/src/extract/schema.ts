import type { BillInput, Category, Phase } from "@bill-samjho/tariff";

/** What the model reads off a bill photo, and what the user confirms or edits. Missing values are null. */
export interface ExtractedBill {
  isElectricityBill: boolean;
  utility: string | null;
  /** YYYY-MM */
  billingMonth: string | null;
  /** YYYY-MM-DD */
  dueDate: string | null;
  /** YYYY-MM-DD: when the meter was read for this bill (start of the next cycle, used by Slab Guard). */
  readingDate: string | null;
  tariffCode: string | null;
  category: Category | null;
  sanctionedLoadKw: number | null;
  phase: Phase | null;
  previousReading: number | null;
  currentReading: number | null;
  multiplier: number | null;
  /** Maximum demand indicator (kW), printed as MDI. */
  mdiKw: number | null;
  units: number | null;
  /** Time-of-use meters print two rows: off-peak first, then peak. */
  tou: { offPeakUnits: number; peakUnits: number } | null;
  /** Monthly units history printed on the bill. */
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
    meterRent: number | null;
    /** 2026 web bills print these totals instead of the itemised lines above. */
    totalElectricity: number | null;
    subsidy: number | null;
    netElectricity: number | null;
    taxes: number | null;
    installment: number | null;
    billAdjustment: number | null;
    other: { label: string; amount: number }[];
  };
  currentBill: number | null;
  arrears: number | null;
  totalPayable: number | null;
  /** Government notice on 2026 bills: "your bill would be Rs X; the government gives you Rs Y subsidy". */
  govtNotice: { billWithoutSubsidy: number | null; subsidy: number | null } | null;
  /** Field names the model could not read clearly. The confirm screen highlights these. */
  uncertainFields: string[];
  notes: string | null;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const NUM = { type: ["number", "null"] } as const;
const STR = { type: ["string", "null"] } as const;

/** JSON schema given to Bedrock as the tool input, so the model must answer in this exact shape. */
export const extractionJsonSchema = {
  type: "object",
  properties: {
    isElectricityBill: { type: "boolean", description: "False if the image is not a Pakistani electricity bill." },
    utility: { ...STR, description: "Distribution company, e.g. LESCO." },
    billingMonth: { ...STR, description: "Billing month as YYYY-MM." },
    dueDate: { ...STR, description: "Due date as YYYY-MM-DD." },
    readingDate: { ...STR, description: "Meter reading date as YYYY-MM-DD." },
    tariffCode: { ...STR, description: "Tariff code exactly as printed, e.g. A-1a(01)." },
    category: {
      type: ["string", "null"],
      enum: ["protected", "unprotected", "lifeline", null],
      description: "Only if the bill states it (e.g. 'Protected' / 'Non-Protected' / 'Lifeline'). Otherwise null.",
    },
    sanctionedLoadKw: { ...NUM, description: "Sanctioned load in kW (often labelled LOAD or SANC LOAD)." },
    phase: { type: ["string", "null"], enum: ["single", "three", null] },
    previousReading: NUM,
    currentReading: NUM,
    multiplier: { ...NUM, description: "Meter multiplying factor (MF), usually 1." },
    mdiKw: { ...NUM, description: "MDI (maximum demand) in kW, if printed." },
    units: { ...NUM, description: "Total units (kWh) billed this month. If the meter table has several rows, the sum of the rows." },
    meterRows: {
      type: "array",
      description: "Every row of the meter reading table, top to bottom (time-of-use meters have two rows).",
      items: {
        type: "object",
        properties: { previousReading: NUM, presentReading: NUM, units: { type: "number" } },
        required: ["previousReading", "presentReading", "units"],
      },
    },
    govtNotice: {
      type: ["object", "null"],
      description:
        "The Urdu government subsidy notice, if present: 'aap ka mojooda bijli ka bill X rupay hai. Hukoomat-e-Pakistan aap ko Y rupay ki subsidy de rahi hai'.",
      properties: { billWithoutSubsidy: NUM, subsidy: NUM },
    },
    history: {
      type: "array",
      description: "The monthly consumption history table, one entry per month shown.",
      items: {
        type: "object",
        properties: { month: { type: "string", description: "YYYY-MM" }, units: { type: "number" } },
        required: ["month", "units"],
      },
    },
    chargeLines: {
      type: "array",
      description:
        "Every money line in the charges and totals sections, top to bottom, with the label EXACTLY as printed and its amount. Include current bill, arrears and payable lines.",
      items: {
        type: "object",
        properties: {
          label: { type: "string", description: "Label exactly as printed, e.g. 'COST OF ELECTRICITY', 'GST'." },
          amount: { type: "number", description: "Amount printed on the same line. Negative for credits." },
        },
        required: ["label", "amount"],
      },
    },
    uncertainFields: {
      type: "array",
      items: { type: "string" },
      description: "Names of any fields above you could not read with confidence (e.g. 'units', 'charges.gst').",
    },
    notes: { ...STR, description: "Short note on anything unusual (e.g. 'estimated reading', 'detection bill')." },
  },
  required: [
    "isElectricityBill", "utility", "billingMonth", "dueDate", "readingDate", "tariffCode", "category", "sanctionedLoadKw", "phase",
    "previousReading", "currentReading", "multiplier", "mdiKw", "units", "meterRows", "govtNotice", "history", "chargeLines",
    "uncertainFields", "notes",
  ],
} as const;

// ---------- normalization (the model's output is untrusted input) ----------

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

/** Accepts numbers or strings like "1,234.50", "(120)" or "Rs. 300". Anything else becomes null. */
export function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let s = v.trim().replace(/rs\.?/i, "").replace(/,/g, "").trim();
  let sign = 1;
  if (/^\(.*\)$/.test(s)) {
    sign = -1;
    s = s.slice(1, -1);
  }
  if (s.endsWith("-")) {
    sign = -1;
    s = s.slice(0, -1);
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return sign * Number(s);
}

const toStr = (v: unknown, max = 200): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim().slice(0, max) : null;

const toMonth = (v: unknown): string | null => {
  const s = toStr(v);
  return s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s) ? s : null;
};

const toDate = (v: unknown): string | null => {
  const s = toStr(v);
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};

const oneOf = <T extends string>(v: unknown, options: readonly T[]): T | null =>
  typeof v === "string" && (options as readonly string[]).includes(v) ? (v as T) : null;

const nonNegInt = (v: unknown): number | null => {
  const n = toNumber(v);
  return n !== null && n >= 0 ? Math.round(n) : null;
};

const positive = (v: unknown): number | null => {
  const n = toNumber(v);
  return n !== null && n > 0 ? n : null;
};

type ChargeField = Exclude<keyof ExtractedBill["charges"], "other">;
type TotalField = "currentBill" | "arrears" | "totalPayable";

/** Printed label -> field. Order matters: the first match wins (e.g. "F.C SURCHARGE" before fuel adjustment). */
const LABEL_RULES: [RegExp, ChargeField | TotalField | "skip"][] = [
  [/after\s+due\s+date|l\.?\s?p\.?\s*surcharge|late\s+payment/i, "skip"],
  [/within\s+due\s+date|total\s+payable|amount\s+payable|^payable|grand\s+total/i, "totalPayable"],
  [/net\s+electricity/i, "netElectricity"],
  [/total\s+electricity/i, "totalElectricity"],
  [/subsid/i, "subsidy"],
  [/^taxes$/i, "taxes"],
  [/install?ment/i, "installment"],
  [/^adjustments?$/i, "billAdjustment"],
  [/meter\s+rent|\bm-?\s?rent\b/i, "meterRent"],
  [/current\s+bill/i, "currentBill"],
  [/arrear/i, "arrears"],
  [/cost\s+of\s+electricity|energy\s+charge|^energy\b|variable\s+charge/i, "energy"],
  [/fixed\s+charge/i, "fixed"],
  [/f\.?\s?c\.?\s*sur/i, "fcSurcharge"],
  [/fuel|\bf\.?\s?p\.?\s?a\b|\bf\.?\s?c\.?\s?a\b/i, "fca"],
  [/\bq\.?\s?t\.?\s?a\b|\bqtr\b|quarter/i, "qta"],
  [/electricity\s+duty|\be\.?\s?duty\b|^e\.?d\.?$/i, "electricityDuty"],
  [/\bg\.?\s?s\.?\s?t\b|sales\s+tax/i, "gst"],
  [/income\s+tax|\bi\.?\s?tax\b/i, "incomeTax"],
  [/\bp?tv\s+fee/i, "tvFee"],
  [/^(sub\s*)?total\b|charges\s+total|^total\s/i, "skip"],
];

/** Maps printed charge lines to fields in code, so a model can't shift values between fields. */
export function mapChargeLines(lines: { label: string; amount: number }[]) {
  const charges: ExtractedBill["charges"] = {
    energy: null, fixed: null, fcSurcharge: null, fca: null, qta: null, electricityDuty: null, gst: null,
    incomeTax: null, tvFee: null, meterRent: null, totalElectricity: null, subsidy: null, netElectricity: null, taxes: null,
    installment: null, billAdjustment: null, other: [],
  };
  const totals: Record<TotalField, number | null> = { currentBill: null, arrears: null, totalPayable: null };
  for (const { label, amount } of lines) {
    const field = LABEL_RULES.find(([re]) => re.test(label.trim()))?.[1];
    if (field === "skip") continue;
    if (field === "currentBill" || field === "arrears" || field === "totalPayable") {
      totals[field] ??= amount;
    } else if (field) {
      charges[field] = (charges[field] ?? 0) + amount;
    } else if (charges.other.length < 10) {
      charges.other.push({ label: label.trim().slice(0, 60), amount });
    }
  }
  return { charges, totals };
}

/** Cleans the model's (or the user's) JSON into a well-typed ExtractedBill. Never throws. */
export function normalizeExtraction(input: unknown): ExtractedBill {
  const r = isObj(input) ? input : {};
  const history = Array.isArray(r.history) ? r.history : [];

  // Model output has printed chargeLines; a confirmed bill from the UI already has a charges object.
  let c: Raw = isObj(r.charges) ? r.charges : {};
  let totals: Raw = r;
  if (Array.isArray(r.chargeLines)) {
    const lines = r.chargeLines
      .filter(isObj)
      .map((l) => ({ label: toStr(l.label, 80), amount: toNumber(l.amount) }))
      .filter((l): l is { label: string; amount: number } => l.label !== null && l.amount !== null)
      .slice(0, 40);
    const mapped = mapChargeLines(lines);
    c = mapped.charges as unknown as Raw;
    totals = mapped.totals;
  }
  const others = Array.isArray(c.other) ? c.other : [];

  // Time-of-use: from the confirm form (r.tou) or from two meter rows (off-peak first, then peak).
  const rows = (Array.isArray(r.meterRows) ? r.meterRows : []).filter(isObj).map((m) => nonNegInt(m.units));
  let tou: ExtractedBill["tou"] = null;
  if (isObj(r.tou)) {
    const off = nonNegInt(r.tou.offPeakUnits);
    const peak = nonNegInt(r.tou.peakUnits);
    if (off !== null && peak !== null) tou = { offPeakUnits: off, peakUnits: peak };
  } else if (rows.length === 2 && rows[0] != null && rows[1] != null) {
    tou = { offPeakUnits: rows[0], peakUnits: rows[1] };
  }
  let units = nonNegInt(r.units);
  if (tou && units === null) units = tou.offPeakUnits + tou.peakUnits;
  const notice = isObj(r.govtNotice) ? r.govtNotice : null;

  return {
    isElectricityBill: r.isElectricityBill !== false,
    utility: toStr(r.utility, 40),
    billingMonth: toMonth(r.billingMonth),
    dueDate: toDate(r.dueDate),
    readingDate: toDate(r.readingDate),
    tariffCode: toStr(r.tariffCode, 40),
    category: oneOf(r.category, ["protected", "unprotected", "lifeline"] as const),
    sanctionedLoadKw: positive(r.sanctionedLoadKw),
    phase: oneOf(r.phase, ["single", "three"] as const),
    previousReading: nonNegInt(r.previousReading),
    currentReading: nonNegInt(r.currentReading),
    multiplier: positive(r.multiplier),
    mdiKw: positive(r.mdiKw),
    units,
    tou,
    history: history
      .filter(isObj)
      .map((h) => ({ month: toMonth(h.month), units: nonNegInt(h.units) }))
      .filter((h): h is { month: string; units: number } => h.month !== null && h.units !== null)
      .slice(0, 24),
    charges: {
      energy: toNumber(c.energy),
      fixed: toNumber(c.fixed),
      fcSurcharge: toNumber(c.fcSurcharge),
      fca: toNumber(c.fca),
      qta: toNumber(c.qta),
      electricityDuty: toNumber(c.electricityDuty),
      gst: toNumber(c.gst),
      incomeTax: toNumber(c.incomeTax),
      tvFee: toNumber(c.tvFee),
      meterRent: toNumber(c.meterRent),
      totalElectricity: toNumber(c.totalElectricity),
      subsidy: toNumber(c.subsidy),
      netElectricity: toNumber(c.netElectricity),
      taxes: toNumber(c.taxes),
      installment: toNumber(c.installment),
      billAdjustment: toNumber(c.billAdjustment),
      other: others
        .filter(isObj)
        .map((o) => ({ label: toStr(o.label, 60), amount: toNumber(o.amount) }))
        .filter((o): o is { label: string; amount: number } => o.label !== null && o.amount !== null)
        .slice(0, 10),
    },
    currentBill: toNumber(totals.currentBill),
    arrears: toNumber(totals.arrears),
    totalPayable: toNumber(totals.totalPayable),
    govtNotice:
      notice && (toNumber(notice.billWithoutSubsidy) !== null || toNumber(notice.subsidy) !== null)
        ? { billWithoutSubsidy: toNumber(notice.billWithoutSubsidy), subsidy: toNumber(notice.subsidy) }
        : null,
    uncertainFields: (Array.isArray(r.uncertainFields) ? r.uncertainFields : [])
      .map((f) => toStr(f, 40))
      .filter((f): f is string => f !== null)
      .slice(0, 30),
    notes: toStr(r.notes, 300),
  };
}

/**
 * Turns a confirmed bill into the tariff engine's input.
 * History is sorted newest first, and the bill's own month is dropped from it.
 */
export function toBillInput(bill: ExtractedBill): BillInput {
  if (bill.units === null) throw new ValidationError("Units consumed is required.");
  const monthlyHistory = [...bill.history]
    .filter((h) => h.month !== bill.billingMonth)
    .sort((a, b) => b.month.localeCompare(a.month));
  const history = monthlyHistory.map((h) => h.units);

  const input: BillInput = { units: bill.units, history, monthlyHistory, charges: {} };
  const set = <K extends keyof BillInput>(key: K, value: BillInput[K] | null) => {
    if (value !== null && value !== undefined) input[key] = value;
  };
  set("category", bill.category);
  set("sanctionedLoadKw", bill.sanctionedLoadKw);
  set("phase", bill.phase);
  set("previousReading", bill.previousReading);
  set("currentReading", bill.currentReading);
  set("multiplier", bill.multiplier);
  set("billingMonth", bill.billingMonth);
  set("mdiKw", bill.mdiKw);
  if (bill.tou) {
    if (bill.tou.offPeakUnits + bill.tou.peakUnits !== bill.units) {
      throw new ValidationError("Peak and off-peak units must add up to the units used.");
    }
    input.tou = bill.tou;
  }
  set("currentBill", bill.currentBill);
  set("arrears", bill.arrears);
  set("totalPayable", bill.totalPayable);

  const { other, ...lines } = bill.charges;
  for (const [key, value] of Object.entries(lines)) {
    if (value !== null) (input.charges as Record<string, number>)[key] = value;
  }
  if (other.length > 0) input.charges.other = other;
  return input;
}
