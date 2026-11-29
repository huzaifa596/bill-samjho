import { parseTariff } from "@bill-samjho/tariff";
import raw from "../../data/tariffs/lesco-residential.json";

/** The same reviewed tariff file the backend uses, so the what-if slider matches the audit. */
export const tariff = parseTariff(raw);

export const rs = (n: number, digits = 0) =>
  `Rs. ${n.toLocaleString("en-PK", { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;
