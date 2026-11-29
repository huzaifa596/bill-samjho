import { adjustmentsFor, parseTariff } from "@bill-samjho/tariff";
// Bundled into the Lambda by esbuild, so the deployed code always uses the reviewed tariff files.
import rawAdjustments from "../../../data/tariffs/adjustments.json" with { type: "json" };
import raw from "../../../data/tariffs/lesco-residential.json" with { type: "json" };

export const tariff = parseTariff(raw);

/** Fuel and quarterly adjustments for a bill month, or null if not in our data yet. */
export const adjustmentsForMonth = (billMonth: string | null) => adjustmentsFor(rawAdjustments, billMonth);
