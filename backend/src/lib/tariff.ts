import { parseTariff } from "@bill-samjho/tariff";
// Bundled into the Lambda by esbuild, so the deployed code always uses the reviewed tariff file.
import raw from "../../../data/tariffs/lesco-residential.json" with { type: "json" };

export const tariff = parseTariff(raw);
