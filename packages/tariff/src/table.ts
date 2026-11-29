import type { Adjustments, Category, Slab, TariffTable } from "./types.js";

type Json = Record<string, unknown>;

function obj(v: unknown, where: string): Json {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    throw new Error(`tariff: expected an object at ${where}`);
  }
  return v as Json;
}

function num(v: unknown, where: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`tariff: expected a number at ${where}`);
  }
  return v;
}

function str(v: unknown, where: string): string {
  if (typeof v !== "string") throw new Error(`tariff: expected a string at ${where}`);
  return v;
}

function parseSlabs(v: unknown, where: string): Slab[] {
  if (!Array.isArray(v) || v.length === 0) throw new Error(`tariff: expected slabs at ${where}`);
  const slabs = v.map((raw, i): Slab => {
    const s = obj(raw, `${where}[${i}]`);
    const slab: Slab = {
      from: num(s.from, `${where}[${i}].from`),
      to: s.to === null ? Infinity : num(s.to, `${where}[${i}].to`),
      ratePerKwh: num(s.rate_per_kwh, `${where}[${i}].rate_per_kwh`),
      fixedPerKwMonth: num(s.fixed_per_kw_month, `${where}[${i}].fixed_per_kw_month`),
    };
    if (typeof s.uncertain === "string") slab.uncertain = s.uncertain;
    return slab;
  });
  // Slabs must be contiguous and start at 1, or units could fall through a gap.
  slabs.forEach((s, i) => {
    const expectedFrom = i === 0 ? 1 : slabs[i - 1]!.to + 1;
    if (s.from !== expectedFrom || s.to < s.from) {
      throw new Error(`tariff: slabs at ${where} are not contiguous at index ${i}`);
    }
  });
  return slabs;
}

/**
 * Turns the raw JSON in `data/tariffs/lesco-residential.json` into a validated TariffTable.
 * Throws on any missing or malformed value, so a bad tariff file fails loudly instead of mis-billing.
 */
export function parseTariff(raw: unknown, id = "lesco-residential"): TariffTable {
  const root = obj(raw, "root");
  const source = obj(root.source, "source");
  const below5 = obj(root.sanctioned_load_below_5kw, "sanctioned_load_below_5kw");
  const minimum = obj(root.minimum_monthly_charge, "minimum_monthly_charge");
  const rules = obj(root.rules_not_in_this_document, "rules_not_in_this_document");
  const protectedStatus = obj(rules.protected_status, "rules_not_in_this_document.protected_status");
  const tou = obj(root.sanctioned_load_5kw_and_above_tou, "sanctioned_load_5kw_and_above_tou");
  const fc = obj(root.fc_surcharge_per_kwh, "fc_surcharge_per_kwh");
  const taxes = obj(root.taxes, "taxes");
  const meterRent = obj(root.meter_rent, "meter_rent");

  const categories: Category[] = ["lifeline", "protected", "unprotected"];
  const slabs = {} as Record<Category, Slab[]>;
  const benefit = {} as Record<Category, boolean>;
  for (const c of categories) {
    const block = obj(below5[c], `sanctioned_load_below_5kw.${c}`);
    slabs[c] = parseSlabs(block.slabs, `sanctioned_load_below_5kw.${c}.slabs`);
    benefit[c] = block.one_previous_slab_benefit === true;
  }

  return {
    id,
    source: {
      document: str(source.document, "source.document"),
      url: str(source.url, "source.url"),
      page: str(source.page, "source.page"),
    },
    slabs,
    previousSlabBenefit: benefit,
    minimumCharge: {
      single: num(minimum.single_phase, "minimum_monthly_charge.single_phase"),
      three: num(minimum.three_phase, "minimum_monthly_charge.three_phase"),
    },
    protectedRule: {
      maxUnits: 200,
      months: 6,
      verified: !String(protectedStatus.status ?? "").startsWith("UNVERIFIED"),
    },
    tou: {
      peakPerKwh: num(tou.peak_per_kwh, "tou.peak_per_kwh"),
      offPeakPerKwh: num(tou.off_peak_per_kwh, "tou.off_peak_per_kwh"),
      fixedPerKwMonth: num(tou.fixed_per_kw_month, "tou.fixed_per_kw_month"),
    },
    fcSurchargePerKwh: {
      protected: num(fc.protected, "fc_surcharge_per_kwh.protected"),
      unprotected: num(fc.unprotected, "fc_surcharge_per_kwh.unprotected"),
      lifeline: num(fc.lifeline, "fc_surcharge_per_kwh.lifeline"),
      tou: num(fc.tou, "fc_surcharge_per_kwh.tou"),
    },
    taxes: {
      electricityDutyRate: num(taxes.electricity_duty_rate, "taxes.electricity_duty_rate"),
      gstRate: num(taxes.gst_rate, "taxes.gst_rate"),
    },
    meterRent: num(meterRent.amount, "meter_rent.amount"),
  };
}

/** Parses data/tariffs/adjustments.json and returns the adjustments for one bill month (YYYY-MM), if known. */
export function adjustmentsFor(raw: unknown, billMonth: string | null | undefined): Adjustments | null {
  if (!billMonth) return null;
  const root = obj(raw, "adjustments");
  const entry = root[billMonth];
  if (entry === undefined) return null;
  const e = obj(entry, billMonth);
  const result: Adjustments = { qtaPerKwh: num(e.qta_per_kwh, `${billMonth}.qta_per_kwh`) };
  if (e.fpa !== undefined) {
    const f = obj(e.fpa, `${billMonth}.fpa`);
    result.fpa = { referenceMonth: str(f.reference_month, `${billMonth}.fpa.reference_month`), ratePerKwh: num(f.rate_per_kwh, `${billMonth}.fpa.rate_per_kwh`) };
  }
  return result;
}
