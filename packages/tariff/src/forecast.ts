export interface Reading {
  /** YYYY-MM-DD */
  date: string;
  reading: number;
}

export interface ForecastInput {
  /** Reading and date printed on the last bill: the start of the current cycle. */
  start: Reading;
  /** Meter readings taken since, in any order. */
  readings: Reading[];
  /** Units to stay at or under (200 keeps protected status). */
  limit: number;
  /** Length of a billing cycle in days (LESCO reads roughly monthly). */
  cycleDays?: number;
  multiplier?: number;
}

export interface Forecast {
  status: "no-data" | "safe" | "close" | "will-cross" | "crossed";
  unitsSoFar: number;
  daysElapsed: number;
  daysLeft: number;
  /** Average units per day so far. */
  dailyRate: number;
  projectedUnits: number;
  /** Date (YYYY-MM-DD) the limit is reached at the current rate, if within this cycle. */
  crossDate: string | null;
  /** Units per day you can still use for the rest of the cycle and stay at or under the limit. */
  dailyBudget: number;
  cycleEnd: string;
  latest: Reading;
}

const DAY = 86_400_000;
const toTime = (d: string) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  if (Number.isNaN(t)) throw new Error(`Invalid date ${d}`);
  return t;
};
const toDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * Slab Guard: projects this cycle's units from meter readings with a straight-line daily rate.
 * "close" means the projection is within 10% of the limit.
 */
export function forecastCycle(input: ForecastInput): Forecast {
  const cycleDays = input.cycleDays ?? 30;
  const mf = input.multiplier ?? 1;
  const startT = toTime(input.start.date);
  const cycleEndT = startT + cycleDays * DAY;

  const valid = input.readings
    .filter((r) => toTime(r.date) > startT && r.reading >= input.start.reading)
    .sort((a, b) => toTime(a.date) - toTime(b.date) || a.reading - b.reading);
  const latest = valid.at(-1) ?? input.start;

  const daysElapsed = Math.round((toTime(latest.date) - startT) / DAY);
  const unitsSoFar = (latest.reading - input.start.reading) * mf;
  const daysLeft = Math.max(0, cycleDays - daysElapsed);
  const remaining = input.limit - unitsSoFar;
  const dailyBudget = daysLeft > 0 ? Math.max(0, Math.floor((remaining / daysLeft) * 10) / 10) : 0;
  const base = { unitsSoFar, daysElapsed, daysLeft, cycleEnd: toDate(cycleEndT), latest, dailyBudget };

  if (daysElapsed <= 0) {
    return { ...base, status: "no-data", dailyRate: 0, projectedUnits: unitsSoFar, crossDate: null, dailyBudget: Math.floor((input.limit / cycleDays) * 10) / 10 };
  }
  const dailyRate = Math.round((unitsSoFar / daysElapsed) * 100) / 100;
  const projectedUnits = Math.round(unitsSoFar + dailyRate * daysLeft);

  let crossDate: string | null = null;
  if (unitsSoFar > input.limit) {
    return { ...base, status: "crossed", dailyRate, projectedUnits, crossDate: latest.date, dailyBudget: 0 };
  }
  if (dailyRate > 0) {
    const daysToCross = Math.ceil((input.limit - unitsSoFar) / dailyRate);
    const t = toTime(latest.date) + daysToCross * DAY;
    if (t <= cycleEndT) crossDate = toDate(t);
  }
  const status = projectedUnits > input.limit ? "will-cross" : projectedUnits > input.limit * 0.9 ? "close" : "safe";
  return { ...base, status, dailyRate, projectedUnits, crossDate };
}
