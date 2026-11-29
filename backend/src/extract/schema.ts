import type { BillInput, Category, Phase } from "@bill-samjho/tariff";

/** What the model reads off a bill photo, and what the user confirms or edits. Missing values are null. */
export interface ExtractedBill {
  isElectricityBill: boolean;
  utility: string | null;
  /** YYYY-MM */
  billingMonth: string | null;
  /** YYYY-MM-DD */
  dueDate: string | null;
  tariffCode: string | null;
  category: Category | null;
  sanctionedLoadKw: number | null;
  phase: Phase | null;
  previousReading: number | null;
  currentReading: number | null;
  multiplier: number | null;
  units: number | null;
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
    other: { label: string; amount: number }[];
  };
  currentBill: number | null;
  arrears: number | null;
  totalPayable: number | null;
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
    units: { ...NUM, description: "Units (kWh) billed this month." },
    history: {
      type: "array",
      description: "The monthly consumption history table, one entry per month shown.",
      items: {
        type: "object",
        properties: { month: { type: "string", description: "YYYY-MM" }, units: { type: "number" } },
        required: ["month", "units"],
      },
    },
    charges: {
      type: "object",
      properties: {
        energy: { ...NUM, description: "Cost of electricity / energy charges (units x rate)." },
        fixed: { ...NUM, description: "Fixed charges." },
        fcSurcharge: { ...NUM, description: "F.C. surcharge." },
        fca: { ...NUM, description: "Fuel price/charges adjustment (FPA/FCA). Negative if a credit." },
        qta: { ...NUM, description: "Quarterly tariff adjustment (QTR/QTA). Negative if a credit." },
        electricityDuty: { ...NUM, description: "Electricity duty (E.D.)." },
        gst: { ...NUM, description: "General sales tax (GST)." },
        incomeTax: { ...NUM, description: "Income tax (I.TAX)." },
        tvFee: { ...NUM, description: "TV fee, if printed." },
        other: {
          type: "array",
          items: {
            type: "object",
            properties: { label: { type: "string" }, amount: { type: "number" } },
            required: ["label", "amount"],
          },
        },
      },
      required: ["energy", "fixed", "fcSurcharge", "fca", "qta", "electricityDuty", "gst", "incomeTax", "tvFee", "other"],
    },
    currentBill: { ...NUM, description: "Current month's bill before arrears." },
    arrears: NUM,
    totalPayable: { ...NUM, description: "Amount payable within due date." },
    uncertainFields: {
      type: "array",
      items: { type: "string" },
      description: "Names of any fields above you could not read with confidence (e.g. 'units', 'charges.gst').",
    },
    notes: { ...STR, description: "Short note on anything unusual (e.g. 'estimated reading', 'detection bill')." },
  },
  required: [
    "isElectricityBill", "utility", "billingMonth", "dueDate", "tariffCode", "category", "sanctionedLoadKw", "phase",
    "previousReading", "currentReading", "multiplier", "units", "history", "charges", "currentBill", "arrears",
    "totalPayable", "uncertainFields", "notes",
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

/** Cleans the model's (or the user's) JSON into a well-typed ExtractedBill. Never throws. */
export function normalizeExtraction(input: unknown): ExtractedBill {
  const r = isObj(input) ? input : {};
  const c = isObj(r.charges) ? r.charges : {};
  const others = Array.isArray(c.other) ? c.other : [];
  const history = Array.isArray(r.history) ? r.history : [];

  return {
    isElectricityBill: r.isElectricityBill !== false,
    utility: toStr(r.utility, 40),
    billingMonth: toMonth(r.billingMonth),
    dueDate: toDate(r.dueDate),
    tariffCode: toStr(r.tariffCode, 40),
    category: oneOf(r.category, ["protected", "unprotected", "lifeline"] as const),
    sanctionedLoadKw: positive(r.sanctionedLoadKw),
    phase: oneOf(r.phase, ["single", "three"] as const),
    previousReading: nonNegInt(r.previousReading),
    currentReading: nonNegInt(r.currentReading),
    multiplier: positive(r.multiplier),
    units: nonNegInt(r.units),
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
      other: others
        .filter(isObj)
        .map((o) => ({ label: toStr(o.label, 60), amount: toNumber(o.amount) }))
        .filter((o): o is { label: string; amount: number } => o.label !== null && o.amount !== null)
        .slice(0, 10),
    },
    currentBill: toNumber(r.currentBill),
    arrears: toNumber(r.arrears),
    totalPayable: toNumber(r.totalPayable),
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
  const history = [...bill.history]
    .filter((h) => h.month !== bill.billingMonth)
    .sort((a, b) => b.month.localeCompare(a.month))
    .map((h) => h.units);

  const input: BillInput = { units: bill.units, history, charges: {} };
  const set = <K extends keyof BillInput>(key: K, value: BillInput[K] | null) => {
    if (value !== null && value !== undefined) input[key] = value;
  };
  set("category", bill.category);
  set("sanctionedLoadKw", bill.sanctionedLoadKw);
  set("phase", bill.phase);
  set("previousReading", bill.previousReading);
  set("currentReading", bill.currentReading);
  set("multiplier", bill.multiplier);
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
