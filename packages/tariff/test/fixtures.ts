import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseTariff } from "../src/index.js";

const path = fileURLToPath(new URL("../../../data/tariffs/lesco-residential.json", import.meta.url));

/** The real tariff file the app ships with, so tests fail if it is ever edited wrongly. */
export const rawTariff = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
export const tariff = parseTariff(rawTariff);

const adjPath = fileURLToPath(new URL("../../../data/tariffs/adjustments.json", import.meta.url));
export const rawAdjustments = JSON.parse(readFileSync(adjPath, "utf8")) as Record<string, unknown>;
