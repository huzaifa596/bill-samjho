/** Residential consumer categories under tariff A-1 (sanctioned load below 5 kW). */
export type Category = "lifeline" | "protected" | "unprotected";

export type Phase = "single" | "three";

export interface Slab {
  /** First unit of the slab (inclusive). */
  from: number;
  /** Last unit of the slab (inclusive). `Infinity` for the open top slab. */
  to: number;
  /** Variable charge actually billed (GoP applicable), Rs/kWh. */
  ratePerKwh: number;
  /** Fixed charge, Rs per kW of sanctioned load per month. 0 when none applies. */
  fixedPerKwMonth: number;
  /** Set when a digit in the official scan was unclear; carries the alternative reading. */
  uncertain?: string;
}

export interface TariffTable {
  id: string;
  source: { document: string; url: string; page: string };
  slabs: Record<Category, Slab[]>;
  /** Which categories get the "one previous slab" benefit. */
  previousSlabBenefit: Record<Category, boolean>;
  /** Minimum monthly charge, applied only where no fixed charge applies. */
  minimumCharge: Record<Phase, number>;
  protectedRule: {
    maxUnits: number;
    months: number;
    /** False until confirmed from an official source or a real bill. */
    verified: boolean;
  };
  /** Time-of-use tariff (sanctioned load 5 kW and above). */
  tou: { peakPerKwh: number; offPeakPerKwh: number; fixedPerKwMonth: number };
  /** FC surcharge per kWh by billing category. */
  fcSurchargePerKwh: Record<Category | "tou", number>;
  taxes: { electricityDutyRate: number; gstRate: number };
  meterRent: number;
}

/** Monthly/quarterly adjustments for a bill month (from data/tariffs/adjustments.json). */
export interface Adjustments {
  qtaPerKwh: number;
  fpa?: { referenceMonth: string; ratePerKwh: number };
}

export interface ChargeLine {
  label?: "peak" | "off-peak";
  units: number;
  ratePerKwh: number;
  amount: number;
}

export interface Charges {
  /** Category as billed after applying limits (e.g. protected above 200 units becomes unprotected). */
  category: Category;
  /** True for a time-of-use bill (peak/off-peak rates). */
  isTou: boolean;
  requestedCategory: Category;
  units: number;
  slab: Slab;
  energy: { lines: ChargeLine[]; total: number };
  /** `null` when the sanctioned load is unknown. */
  fixed: { sanctionedLoadKw: number; ratePerKwMonth: number; amount: number } | null;
  minimumChargeApplied: boolean;
  /** Energy + fixed (or the minimum charge). Taxes and adjustments are not included. */
  total: number;
  notes: string[];
}

export interface ChargeInput {
  units: number;
  category: Category;
  /** Sanctioned load in kW, as printed on the bill. */
  sanctionedLoadKw?: number;
  phase?: Phase;
  /** Time-of-use meter: units split into peak and off-peak (they must add up to `units`). */
  tou?: { peakUnits: number; offPeakUnits: number };
  /** Maximum demand indicator (kW). ToU fixed charges use the higher of MDI and 50% of sanctioned load. */
  mdiKw?: number;
}
