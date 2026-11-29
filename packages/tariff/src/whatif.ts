import { computeCharges } from "./charges.js";
import { sub } from "./money.js";
import { protectedEligibility } from "./status.js";
import type { ChargeInput, Charges, TariffTable } from "./types.js";

export interface SlabSaving {
  targetUnits: number;
  unitsToCut: number;
  current: Charges;
  target: Charges;
  /** Energy + fixed saved by staying at `targetUnits`. Taxes would add to this. */
  savings: number;
}

/**
 * "If you had used N fewer units, you'd have dropped into a cheaper slab and saved Rs. X."
 * Returns null when the bill is already in the lowest slab.
 * For a protected consumer above 200 units, the target is 200: staying there keeps protected rates.
 */
export function slabSaving(input: ChargeInput, tariff: TariffTable): SlabSaving | null {
  const current = computeCharges(input, tariff);
  const targetUnits = current.slab.from - 1;
  if (targetUnits < 1) return null;
  const target = computeCharges({ ...input, units: targetUnits }, tariff);
  return {
    targetUnits,
    unitsToCut: input.units - targetUnits,
    current,
    target,
    savings: sub(current.total, target.total),
  };
}

export interface CliffCost {
  /** Typical monthly units, from the history average. */
  typicalUnits: number;
  /** Extra paid per month at typical usage once protected status is lost. */
  perMonthExtra: number;
  months: number;
  totalExtra: number;
}

/**
 * Cost of losing protected status: for the next `months` months, the typical monthly usage is billed
 * at unprotected instead of protected rates. Returns null when the history doesn't show a protected consumer.
 */
export function protectedCliffCost(
  units: number,
  history: number[],
  sanctionedLoadKw: number | undefined,
  tariff: TariffTable,
): CliffCost | null {
  const { maxUnits, months } = tariff.protectedRule;
  if (units <= maxUnits) return null;
  if (protectedEligibility(history, tariff).status !== "eligible") return null;
  const recent = history.slice(0, months);
  const typicalUnits = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
  if (typicalUnits < 1) return null;
  const load = sanctionedLoadKw === undefined ? {} : { sanctionedLoadKw };
  const asProtected = computeCharges({ units: typicalUnits, category: "protected", ...load }, tariff);
  const asUnprotected = computeCharges({ units: typicalUnits, category: "unprotected", ...load }, tariff);
  const perMonthExtra = sub(asUnprotected.total, asProtected.total);
  return {
    typicalUnits,
    perMonthExtra,
    months,
    totalExtra: Math.round(perMonthExtra * months * 100) / 100,
  };
}
