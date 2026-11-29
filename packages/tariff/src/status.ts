import type { TariffTable } from "./types.js";

export type Eligibility =
  | { status: "eligible"; months: number }
  | { status: "not-eligible"; lastExceededMonthsAgo: number; units: number; monthsStillNeeded: number }
  | { status: "unknown"; reason: string };

/**
 * Protected-status check from consumption history.
 * Rule (still UNVERIFIED, see tariff.protectedRule.verified): a residential consumer is protected when
 * each of the previous `months` (6) months stayed at or below `maxUnits` (200).
 *
 * @param history units of previous months, most recent first (index 0 = last month).
 */
export function protectedEligibility(history: number[], tariff: TariffTable): Eligibility {
  const { months, maxUnits } = tariff.protectedRule;
  if (history.length < months) {
    return { status: "unknown", reason: `Need ${months} months of history, have ${history.length}.` };
  }
  const window = history.slice(0, months);
  const index = window.findIndex((u) => u > maxUnits);
  if (index === -1) return { status: "eligible", months };
  return {
    status: "not-eligible",
    lastExceededMonthsAgo: index + 1,
    units: window[index]!,
    // Months (counting the current one) that must stay at or below the limit to qualify again.
    monthsStillNeeded: months - index,
  };
}
