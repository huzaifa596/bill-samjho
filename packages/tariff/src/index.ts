export const ENGINE_VERSION = "0.1.0";

export * from "./types.js";
export { parseTariff } from "./table.js";
export { computeCharges, effectiveCategory, slabFor } from "./charges.js";
export { protectedEligibility, type Eligibility } from "./status.js";
export { slabSaving, protectedCliffCost, type SlabSaving, type CliffCost } from "./whatif.js";
export {
  auditBill,
  TOLERANCE_RS,
  type AuditResult,
  type BillCharges,
  type BillInput,
  type Flag,
  type FlagCode,
} from "./audit.js";
