import { add, multiply } from "./money.js";
import type { Category, ChargeInput, ChargeLine, Charges, Slab, TariffTable } from "./types.js";

const LIFELINE_MAX_UNITS = 100;

/**
 * The category a bill must use for this month's units.
 * - Protected status is lost in any month above `protectedRule.maxUnits` (200).
 * - Lifeline status only covers up to 100 units. Above that we bill as unprotected
 *   and say so in a note, because the notification does not spell out this case.
 */
export function effectiveCategory(
  requested: Category,
  units: number,
  tariff: TariffTable,
): { category: Category; note?: string } {
  if (requested === "protected" && units > tariff.protectedRule.maxUnits) {
    return {
      category: "unprotected",
      note: `More than ${tariff.protectedRule.maxUnits} units: protected rates do not apply this month.`,
    };
  }
  if (requested === "lifeline" && units > LIFELINE_MAX_UNITS) {
    return {
      category: "unprotected",
      note: "More than 100 units: lifeline rates do not apply. Billed as unprotected (assumption, check the bill).",
    };
  }
  return { category: requested };
}

/** The slab a given total falls in. Units of 0 use the first slab. */
export function slabFor(units: number, category: Category, tariff: TariffTable): Slab {
  const slabs = tariff.slabs[category];
  const u = Math.max(units, 1);
  const slab = slabs.find((s) => u >= s.from && u <= s.to);
  if (!slab) {
    throw new Error(`No ${category} slab covers ${units} units (the category has a maximum of ${slabs.at(-1)?.to}).`);
  }
  return slab;
}

function energyLines(units: number, category: Category, slab: Slab, tariff: TariffTable): ChargeLine[] {
  if (units <= 0) return [];
  const slabs = tariff.slabs[category];
  const index = slabs.indexOf(slab);
  const previous = index > 0 ? slabs[index - 1] : undefined;

  // "One previous slab" benefit: units up to the previous slab's limit at the previous rate.
  if (tariff.previousSlabBenefit[category] && previous) {
    const lower = previous.to;
    return [
      { units: lower, ratePerKwh: previous.ratePerKwh, amount: multiply(lower, previous.ratePerKwh) },
      { units: units - lower, ratePerKwh: slab.ratePerKwh, amount: multiply(units - lower, slab.ratePerKwh) },
    ];
  }
  // No benefit: every unit at the rate of the slab the total falls in.
  return [{ units, ratePerKwh: slab.ratePerKwh, amount: multiply(units, slab.ratePerKwh) }];
}

/**
 * Recomputes the tariff part of a residential bill: energy charge + fixed charge (or minimum charge).
 * Taxes, FCA, QTA and other pass-through items are NOT included: they are read from the bill.
 */
export function computeCharges(input: ChargeInput, tariff: TariffTable): Charges {
  const { units } = input;
  if (!Number.isInteger(units) || units < 0) {
    throw new Error(`Units must be a whole number of 0 or more (got ${units}).`);
  }
  const notes: string[] = [];
  const eff = effectiveCategory(input.category, units, tariff);
  if (eff.note) notes.push(eff.note);
  const category = eff.category;

  const slab = slabFor(units, category, tariff);
  if (slab.uncertain) notes.push(`Rate for ${slab.from}-${slab.to === Infinity ? "up" : slab.to} units is uncertain: ${slab.uncertain}.`);

  const lines = energyLines(units, category, slab, tariff);
  for (const line of lines) {
    const used = tariff.slabs[category].find((s) => s.ratePerKwh === line.ratePerKwh);
    if (used && used !== slab && used.uncertain) notes.push(`Rate ${used.ratePerKwh} is uncertain: ${used.uncertain}.`);
  }
  const energyTotal = add(...lines.map((l) => l.amount));

  let fixed: Charges["fixed"] = null;
  if (slab.fixedPerKwMonth === 0) {
    fixed = { sanctionedLoadKw: input.sanctionedLoadKw ?? 0, ratePerKwMonth: 0, amount: 0 };
  } else if (input.sanctionedLoadKw !== undefined) {
    if (!(input.sanctionedLoadKw > 0)) throw new Error("Sanctioned load must be more than 0 kW.");
    fixed = {
      sanctionedLoadKw: input.sanctionedLoadKw,
      ratePerKwMonth: slab.fixedPerKwMonth,
      amount: multiply(input.sanctionedLoadKw, slab.fixedPerKwMonth),
    };
  } else {
    notes.push("Sanctioned load unknown: fixed charge not calculated.");
  }

  let total = add(energyTotal, fixed?.amount ?? 0);
  let minimumChargeApplied = false;
  // The minimum monthly charge applies only where no fixed charge applies.
  if (slab.fixedPerKwMonth === 0) {
    const minimum = tariff.minimumCharge[input.phase ?? "single"];
    if (total < minimum) {
      total = minimum;
      minimumChargeApplied = true;
      notes.push(`Minimum monthly charge of Rs. ${minimum} applies.`);
    }
  }

  return {
    category,
    requestedCategory: input.category,
    units,
    slab,
    energy: { lines, total: energyTotal },
    fixed,
    minimumChargeApplied,
    total,
    notes,
  };
}
