import { add, multiply, toPaisa, toRupees } from "./money.js";
import type { Adjustments, Charges, TariffTable } from "./types.js";

export interface FullBillLines {
  energy: number;
  fixed: number;
  fcSurcharge: number;
  qta: number;
  meterRent: number;
  electricityDuty: number;
  gst: number;
  fpa: number;
  fpaDuty: number;
  fpaGst: number;
}

export interface FullBill {
  lines: FullBillLines;
  /** What 2026 LESCO web bills print as "Total Electricity Charges". */
  electricityCharges: number;
  /** What web bills print as "Taxes". */
  taxes: number;
  currentBill: number;
  fpaApplied: { referenceMonth: string; ratePerKwh: number; units: number } | null;
  notes: string[];
}

export interface FullBillContext {
  adjustments: Adjustments | null;
  /** Units of the FPA reference month (from the bill's history table). */
  fpaUnits?: number;
  /** Meter rent in rupees (0 on connections without it). */
  meterRent?: number;
}

const pct = (rate: number, base: number) => toRupees(Math.round(rate * toPaisa(base)));
const wholeRupees = (rate: number, base: number) => Math.round(rate * base);

/**
 * Rebuilds every line of a LESCO residential bill from the tariff part (energy + fixed).
 * Formulas reproduce real Nov-2026 bills to the rupee:
 *   ED  = 1.5% x (energy + QTA)
 *   GST = 18% x (energy + fixed + FC surcharge + QTA + meter rent + ED), whole rupees
 *   FPA = rate x units of the reference month; FPA ED 1.5%; FPA GST 18% of (FPA + FPA ED), whole rupees
 */
export function computeFullBill(charges: Charges, ctx: FullBillContext, tariff: TariffTable): FullBill {
  const notes: string[] = [];
  const { units } = charges;
  const fcRate = charges.isTou ? tariff.fcSurchargePerKwh.tou : tariff.fcSurchargePerKwh[charges.category];
  const energy = charges.energy.total;
  // `charges.total` already includes the minimum charge where it applies; keep it as energy + fixed.
  const fixed = add(charges.total, -energy);
  const fcSurcharge = multiply(units, fcRate);

  let qta = 0;
  if (ctx.adjustments) qta = multiply(units, ctx.adjustments.qtaPerKwh);
  else notes.push("Quarterly adjustment for this bill month is unknown: left out.");

  const meterRent = ctx.meterRent ?? 0;
  const { electricityDutyRate: ed, gstRate: gst } = tariff.taxes;
  const electricityDuty = pct(ed, add(energy, qta));
  const gstAmount = wholeRupees(gst, add(energy, fixed, fcSurcharge, qta, meterRent, electricityDuty));

  let fpa = 0;
  let fpaDuty = 0;
  let fpaGst = 0;
  let fpaApplied: FullBill["fpaApplied"] = null;
  const f = ctx.adjustments?.fpa;
  if (charges.category === "lifeline" && !charges.isTou) {
    notes.push("Fuel adjustment does not apply to lifeline consumers.");
  } else if (f && ctx.fpaUnits !== undefined) {
    fpa = multiply(ctx.fpaUnits, f.ratePerKwh);
    fpaDuty = pct(ed, fpa);
    fpaGst = wholeRupees(gst, add(fpa, fpaDuty));
    fpaApplied = { referenceMonth: f.referenceMonth, ratePerKwh: f.ratePerKwh, units: ctx.fpaUnits };
  } else if (f) {
    notes.push(`Fuel adjustment needs your ${f.referenceMonth} units from the bill history: left out.`);
  } else {
    notes.push("Fuel adjustment for this bill month is unknown: left out.");
  }

  const lines: FullBillLines = {
    energy,
    fixed,
    fcSurcharge,
    qta,
    meterRent,
    electricityDuty,
    gst: gstAmount,
    fpa,
    fpaDuty,
    fpaGst,
  };
  const electricityCharges = add(energy, fixed, fcSurcharge, qta, meterRent, fpa);
  const taxes = add(electricityDuty, gstAmount, fpaDuty, fpaGst);
  return { lines, electricityCharges, taxes, currentBill: add(electricityCharges, taxes), fpaApplied, notes };
}
