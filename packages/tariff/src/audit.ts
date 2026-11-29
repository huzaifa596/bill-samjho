import { computeCharges } from "./charges.js";
import { computeFullBill, type FullBill } from "./fullbill.js";
import { add, sub } from "./money.js";
import { protectedEligibility, type Eligibility } from "./status.js";
import type { Adjustments, Category, Charges, Phase, TariffTable } from "./types.js";
import { protectedCliffCost, slabSaving, type CliffCost, type SlabSaving } from "./whatif.js";

/** Differences up to this many rupees are treated as rounding. */
export const TOLERANCE_RS = 5;

/** Charge lines as printed on the bill. Anything not printed is left undefined. */
export interface BillCharges {
  energy?: number;
  fixed?: number;
  fcSurcharge?: number;
  fca?: number;
  qta?: number;
  electricityDuty?: number;
  gst?: number;
  incomeTax?: number;
  tvFee?: number;
  meterRent?: number;
  other?: { label: string; amount: number }[];
  /** 2026 web bills: "Total Electricity Charges" (energy, fixed, surcharges and adjustments together). */
  totalElectricity?: number;
  subsidy?: number;
  netElectricity?: number;
  /** 2026 web bills: "Taxes" (duty and GST together). */
  taxes?: number;
  installment?: number;
  /** "Adjustments" line (a correction to the bill, not the fuel/quarterly adjustment). */
  billAdjustment?: number;
}

/** A bill after extraction and the user's confirmation. */
export interface BillInput {
  units: number;
  /** Category printed or implied on the bill, if known. */
  category?: Category;
  sanctionedLoadKw?: number;
  phase?: Phase;
  previousReading?: number;
  currentReading?: number;
  multiplier?: number;
  /** Units of previous months, most recent first. */
  history?: number[];
  /** The same history with months (YYYY-MM), used to find the fuel-adjustment reference month. */
  monthlyHistory?: { month: string; units: number }[];
  /** YYYY-MM */
  billingMonth?: string;
  /** Time-of-use meter split (tariff A-1b). */
  tou?: { peakUnits: number; offPeakUnits: number };
  mdiKw?: number;
  charges: BillCharges;
  /** Current month's bill before arrears. */
  currentBill?: number;
  arrears?: number;
  /** Amount payable within the due date. */
  totalPayable?: number;
}

export type FlagCode =
  | "READING_MISMATCH"
  | "CATEGORY_MISMATCH"
  | "ENERGY_MISMATCH"
  | "FIXED_MISMATCH"
  | "TOTAL_MISMATCH"
  | "PAYABLE_MISMATCH"
  | "USAGE_SPIKE"
  | "ARREARS"
  | "LOST_PROTECTED"
  | "UNCERTAIN_RATE"
  | "ASSUMPTION"
  | "BILL_MISMATCH"
  | "BILL_REPRODUCED"
  | "PARTIAL_CHECK";

export interface Flag {
  code: FlagCode;
  severity: "error" | "warning" | "info";
  message: string;
  /** Rupee amount involved. Positive means the bill shows more than expected. */
  amount?: number;
}

export interface AuditResult {
  expected: Charges;
  /** The category this bill should be charged at (after the 200-unit limit is applied). */
  expectedCategory: Category;
  billedCategory?: Category;
  eligibility: Eligibility;
  flags: Flag[];
  /** Sum of energy and fixed overcharges found (Rs). 0 if none. */
  overchargeEstimate: number;
  verdict: "looks-correct" | "check" | "possible-overcharge" | "possible-undercharge";
  slabSaving: SlabSaving | null;
  cliff: CliffCost | null;
  /** Every line of the bill rebuilt from the tariff, when this bill month's adjustments are known. */
  fullBill: FullBill | null;
}

const rs = (n: number) => `Rs. ${n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function chooseCategory(bill: BillInput, eligibility: Eligibility, tariff: TariffTable, flags: Flag[]): Category {
  const max = tariff.protectedRule.maxUnits;
  const ruleNote = tariff.protectedRule.verified ? "" : " (based on the 6-month rule, which is not yet officially confirmed)";
  if (bill.category === "lifeline") return "lifeline";

  if (eligibility.status === "eligible") {
    // Above the limit, computeCharges bills it as unprotected and the audit flags LOST_PROTECTED.
    if (bill.category === "unprotected" && bill.units <= max) {
      flags.push({
        code: "CATEGORY_MISMATCH",
        severity: tariff.protectedRule.verified ? "error" : "warning",
        message: `Billed as unprotected, but the last ${tariff.protectedRule.months} months all stayed at or below ${max} units, so this should be a protected bill${ruleNote}.`,
      });
    }
    return "protected";
  }
  if (eligibility.status === "not-eligible") {
    if (bill.category === "protected") {
      flags.push({
        code: "CATEGORY_MISMATCH",
        severity: "warning",
        message: `Billed as protected, but ${eligibility.units} units ${eligibility.lastExceededMonthsAgo} month(s) ago is above ${max}${ruleNote}.`,
      });
    }
    return "unprotected";
  }
  if (bill.category) return bill.category;
  flags.push({
    code: "ASSUMPTION",
    severity: "info",
    message: "Category not printed and history too short: assuming unprotected.",
  });
  return "unprotected";
}

/** Compares a confirmed bill with the official tariff and lists everything that looks wrong. */
export function auditBill(bill: BillInput, tariff: TariffTable, adjustments: Adjustments | null = null): AuditResult {
  const flags: Flag[] = [];
  const history = bill.history ?? [];
  const eligibility = protectedEligibility(history, tariff);

  // 1. Meter readings must add up to the billed units (ToU meters have two rows, so the single pair can't be checked).
  if (bill.previousReading !== undefined && bill.currentReading !== undefined && !bill.tou) {
    const fromReadings = (bill.currentReading - bill.previousReading) * (bill.multiplier ?? 1);
    if (fromReadings !== bill.units) {
      flags.push({
        code: "READING_MISMATCH",
        severity: "error",
        message: `Meter readings give ${fromReadings} units (${bill.currentReading} - ${bill.previousReading}), but the bill charges for ${bill.units}.`,
        amount: bill.units - fromReadings,
      });
    }
  }

  // 2. Which category the bill should use, then recompute it.
  // Time-of-use connections (5 kW and above) have no protected/unprotected slabs.
  const statusCategory: Category = bill.tou ? "unprotected" : chooseCategory(bill, eligibility, tariff, flags);
  const load = bill.sanctionedLoadKw === undefined ? {} : { sanctionedLoadKw: bill.sanctionedLoadKw };
  const phase = bill.phase === undefined ? {} : { phase: bill.phase };
  const tou = bill.tou ? { tou: bill.tou } : {};
  const mdi = bill.mdiKw === undefined ? {} : { mdiKw: bill.mdiKw };
  const expected = computeCharges({ units: bill.units, category: statusCategory, ...load, ...phase, ...tou, ...mdi }, tariff);
  const expectedCategory = expected.category;

  if (expected.requestedCategory === "protected" && expected.category === "unprotected") {
    flags.push({
      code: "LOST_PROTECTED",
      severity: "warning",
      message: `${bill.units} units is above ${tariff.protectedRule.maxUnits}: protected rates are lost for this bill and, under the 6-month rule, for the next ${tariff.protectedRule.months} months.`,
    });
  }
  for (const note of expected.notes.filter((n) => n.includes("uncertain"))) {
    flags.push({ code: "UNCERTAIN_RATE", severity: "info", message: note });
  }

  // 3. Energy and fixed charges against the tariff.
  let overcharge = 0;
  let undercharge = 0;
  const compare = (code: "ENERGY_MISMATCH" | "FIXED_MISMATCH", label: string, billed: number | undefined, want: number | undefined) => {
    if (billed === undefined || want === undefined) return;
    const diff = sub(billed, want);
    if (Math.abs(diff) <= TOLERANCE_RS) return;
    if (diff > 0) overcharge = add(overcharge, diff);
    else undercharge = add(undercharge, -diff);
    flags.push({
      code,
      severity: "error",
      message: `${label}: the bill shows ${rs(billed)}, the tariff gives ${rs(want)} (${diff > 0 ? "over" : "under"} by ${rs(Math.abs(diff))}).`,
      amount: diff,
    });
  };
  compare("ENERGY_MISMATCH", "Energy charge", bill.charges.energy, expected.energy.total);
  compare("FIXED_MISMATCH", "Fixed charge", bill.charges.fixed, expected.fixed?.amount);

  // 4. The printed lines must add up to the printed current bill.
  const c = bill.charges;
  let printed = [c.energy, c.fixed, c.fcSurcharge, c.fca, c.qta, c.meterRent, c.electricityDuty, c.gst, c.incomeTax, c.tvFee, ...(c.other ?? []).map((o) => o.amount)]
    .filter((v): v is number => v !== undefined);
  const aggregate = c.netElectricity ?? c.totalElectricity;
  if (printed.length === 0 && aggregate !== undefined) {
    // 2026 web bills print only the totals.
    printed = [aggregate, c.taxes].filter((v): v is number => v !== undefined);
  }
  if (bill.currentBill !== undefined && printed.length > 0) {
    const sum = add(...printed);
    const diff = sub(bill.currentBill, sum);
    if (Math.abs(diff) > TOLERANCE_RS) {
      flags.push({
        code: "TOTAL_MISMATCH",
        severity: "warning",
        message: `The charge lines add up to ${rs(sum)}, but the current bill says ${rs(bill.currentBill)} (difference ${rs(diff)}). A line may be missing or misread.`,
        amount: diff,
      });
    }
  }
  if (bill.totalPayable !== undefined && bill.currentBill !== undefined) {
    const want = add(bill.currentBill, bill.arrears ?? 0, c.installment ?? 0, c.billAdjustment ?? 0);
    const diff = sub(bill.totalPayable, want);
    if (Math.abs(diff) > TOLERANCE_RS) {
      flags.push({
        code: "PAYABLE_MISMATCH",
        severity: "warning",
        message: `Payable amount ${rs(bill.totalPayable)} is not current bill + arrears + installments + adjustments (${rs(want)}).`,
        amount: diff,
      });
    }
  }

  // 5. The whole bill, rebuilt line by line (needs this bill month's fuel and quarterly adjustments).
  let fullBill: FullBill | null = null;
  if (adjustments) {
    const fpaMonth = adjustments.fpa?.referenceMonth;
    const fpaUnits = bill.monthlyHistory?.find((h) => h.month === fpaMonth)?.units;
    const fpa = fpaUnits === undefined ? {} : { fpaUnits };
    // Meter rent is charged on some connections only; when the bill doesn't itemise it, use whichever fits.
    const rents = c.meterRent !== undefined ? [c.meterRent] : [tariff.meterRent, 0];
    const target = bill.currentBill ?? (aggregate !== undefined && c.taxes !== undefined ? add(aggregate, c.taxes) : undefined);
    const candidates = rents.map((meterRent) => computeFullBill(expected, { adjustments, ...fpa, meterRent }, tariff));
    fullBill =
      target === undefined
        ? candidates[0]!
        : candidates.reduce((best, x) => (Math.abs(sub(target, x.currentBill)) < Math.abs(sub(target, best.currentBill)) ? x : best));

    if (target !== undefined) {
      const diff = sub(target, fullBill.currentBill);
      const complete = fullBill.fpaApplied !== null;
      if (Math.abs(diff) <= TOLERANCE_RS && complete) {
        flags.push({
          code: "BILL_REPRODUCED",
          severity: "info",
          message: `We rebuilt every line of this bill from the official tariff (energy, fixed, FC surcharge, fuel and quarterly adjustments, duty and GST): ${rs(fullBill.currentBill)}. Your bill says ${rs(target)}.`,
        });
      } else if (Math.abs(diff) > TOLERANCE_RS) {
        const itemised = c.energy !== undefined || c.fixed !== undefined;
        if (complete && !itemised && diff > 0) overcharge = add(overcharge, diff);
        if (complete && !itemised && diff < 0) undercharge = add(undercharge, -diff);
        flags.push({
          code: "BILL_MISMATCH",
          severity: complete ? "error" : "warning",
          message: `Rebuilt from the official tariff, this month's bill should be about ${rs(fullBill.currentBill)}, but it says ${rs(target)} (${diff > 0 ? "higher" : "lower"} by ${rs(Math.abs(diff))}).${complete ? "" : " The fuel adjustment could not be included, so this is approximate."}`,
          amount: diff,
        });
      }
    }
  } else if (aggregate !== undefined || bill.currentBill !== undefined) {
    flags.push({
      code: "PARTIAL_CHECK",
      severity: "info",
      message: `The fuel and quarterly adjustments for ${bill.billingMonth ?? "this bill month"} are not in our data yet, so only the energy and fixed charges were checked.`,
    });
  }

  // 6. Context: spikes and arrears.
  const recent = history.slice(0, 6);
  if (recent.length >= 3) {
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    if (bill.units > 2 * avg && bill.units - avg > 50) {
      flags.push({
        code: "USAGE_SPIKE",
        severity: "warning",
        message: `${bill.units} units is more than double your recent average of ${Math.round(avg)}. Check the meter reading, or whether this is an estimated ("detection") bill.`,
      });
    }
  }
  if ((bill.arrears ?? 0) > 0) {
    flags.push({ code: "ARREARS", severity: "info", message: `This bill includes arrears of ${rs(bill.arrears!)} from earlier months.`, amount: bill.arrears! });
  }

  const hasError = flags.some((f) => f.severity === "error");
  const hasWarning = flags.some((f) => f.severity === "warning");
  const verdict: AuditResult["verdict"] =
    overcharge > 0 ? "possible-overcharge" : undercharge > 0 ? "possible-undercharge" : hasError || hasWarning ? "check" : "looks-correct";

  const result: AuditResult = {
    expected,
    expectedCategory,
    eligibility,
    flags,
    overchargeEstimate: overcharge,
    verdict,
    slabSaving: bill.tou ? null : slabSaving({ units: bill.units, category: statusCategory, ...load, ...phase }, tariff),
    cliff: bill.tou ? null : protectedCliffCost(bill.units, history, bill.sanctionedLoadKw, tariff),
    fullBill,
  };
  if (bill.category) result.billedCategory = bill.category;
  return result;
}
