import type { AuditResult } from "@bill-samjho/tariff";

export const EXPLAIN_TOOL_NAME = "write_explanation";

export const EXPLAIN_SYSTEM_PROMPT = `You explain Pakistani electricity bills to ordinary households in very simple language.

You receive FACTS computed by a tariff engine from the official NEPRA tariff. Rules:
- Use ONLY numbers that appear in the facts. Never calculate, round differently or invent a number, rate or rule.
- Write two versions with the same meaning: simple English, and simple Urdu in Urdu script (not Roman Urdu). Use everyday words a shopkeeper would use; keep technical terms like "units" and "slab" in a form people recognise.
- Be calm and practical. Do not accuse the utility of fraud; say "this looks higher than the tariff" and what to check.
- If a fact says a rule is unverified, say "may" rather than "is".
- If a problem says the bill was rebuilt and matches, say clearly that every line was checked against the official tariff and matches.
- If governmentSubsidyNotice is present, mention in one short sentence that the government is paying that subsidy and the bill asks the household to register (scan the QR) to keep it.
- possibleOverchargeRs is the ONLY overcharge. If it is 0, say the charges match the official tariff for the units used. Never call anything else an overcharge or "overpaid".
- ifYouHadUsedLess and protectedCliff are what-if savings about USAGE, not billing mistakes. Describe them as "you could save", never as money charged wrongly.
- In Urdu use these everyday terms: units = یونٹ, slab = سلیب, protected = پروٹیکٹڈ, non-protected = نان پروٹیکٹڈ, fixed charges = فکسڈ چارجز, bill = بل.
- End with one practical next step.
- This is information, not legal or financial advice.

Always answer by calling the ${EXPLAIN_TOOL_NAME} tool.`;

export const explainJsonSchema = {
  type: "object",
  properties: {
    headlineEn: { type: "string", description: "One sentence verdict, max 15 words." },
    headlineUr: { type: "string", description: "The same verdict in Urdu script." },
    summaryEn: { type: "string", description: "3-5 short sentences: what the user pays for and why." },
    summaryUr: { type: "string", description: "The same summary in Urdu script." },
    tipEn: { type: "string", description: "One practical saving tip or next step based on the facts." },
    tipUr: { type: "string", description: "The same tip in Urdu script." },
  },
  required: ["headlineEn", "headlineUr", "summaryEn", "summaryUr", "tipEn", "tipUr"],
} as const;

export interface Explanation {
  headlineEn: string;
  headlineUr: string;
  summaryEn: string;
  summaryUr: string;
  tipEn: string;
  tipUr: string;
  source: "bedrock" | "fallback";
}

/** Facts only: everything the model may mention, already computed by the engine. */
export function explainFacts(
  audit: AuditResult,
  billingMonth: string | null,
  govtNotice: { billWithoutSubsidy: number | null; subsidy: number | null } | null = null,
) {
  const e = audit.expected;
  const f = audit.fullBill;
  return {
    billingMonth,
    timeOfUse: e.isTou,
    wholeBillRebuilt: f
      ? {
          meaning: "every line rebuilt from the official tariff; compare with what the bill prints",
          rebuiltCurrentBillRs: f.currentBill,
          electricityChargesRs: f.electricityCharges,
          taxesRs: f.taxes,
          lines: f.lines,
          fuelAdjustment: f.fpaApplied,
        }
      : null,
    governmentSubsidyNotice: govtNotice,
    units: e.units,
    category: e.category,
    categoryRequested: e.requestedCategory,
    slab: `${e.slab.from}-${e.slab.to === Infinity ? "and above" : e.slab.to} units`,
    energyLines: e.energy.lines.map((l) => `${l.units} units x Rs. ${l.ratePerKwh} = Rs. ${l.amount}`),
    energyChargeRs: e.energy.total,
    fixedChargeRs: e.fixed?.amount ?? null,
    fixedChargeBasis: e.fixed ? `${e.fixed.sanctionedLoadKw} kW x Rs. ${e.fixed.ratePerKwMonth} per kW` : "sanctioned load unknown",
    tariffTotalRs: e.total,
    note: "Taxes, fuel adjustment (FCA) and quarterly adjustment (QTA) are added on top of the tariff total.",
    verdict: audit.verdict,
    possibleOverchargeRs: audit.overchargeEstimate,
    problems: audit.flags.map((f) => ({ severity: f.severity, message: f.message })),
    protectedRuleVerified: false,
    chargesMatchTariff: audit.overchargeEstimate === 0 && !audit.flags.some((f) => f.code === "ENERGY_MISMATCH" || f.code === "FIXED_MISMATCH"),
    ifYouHadUsedLess: audit.slabSaving
      ? {
          meaning: "what-if saving from lower usage, NOT an overcharge",
          useAtMostUnits: audit.slabSaving.targetUnits,
          unitsToCut: audit.slabSaving.unitsToCut,
          couldHaveSavedRs: audit.slabSaving.savings,
        }
      : null,
    protectedCliff: audit.cliff
      ? {
          meaning: "extra cost over the next months because protected status is lost, NOT an overcharge",
          typicalMonthlyUnits: audit.cliff.typicalUnits,
          extraPerMonthRs: audit.cliff.perMonthExtra,
          months: audit.cliff.months,
          totalExtraRs: audit.cliff.totalExtra,
        }
      : null,
  };
}

const rs = (n: number) => `Rs. ${n.toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;

/** Plain template used when Bedrock is unavailable, so the result page always has text. */
export function fallbackExplanation(audit: AuditResult): Explanation {
  const e = audit.expected;
  const verdictEn: Record<AuditResult["verdict"], string> = {
    "looks-correct": "Your bill matches the official tariff.",
    check: "Your bill mostly matches, but a few things need a look.",
    "possible-overcharge": `Your bill looks ${rs(audit.overchargeEstimate)} higher than the tariff.`,
    "possible-undercharge": "Your bill looks lower than the tariff; you may be billed the difference later.",
  };
  const verdictUr: Record<AuditResult["verdict"], string> = {
    "looks-correct": "آپ کا بل سرکاری ٹیرف کے مطابق ہے۔",
    check: "آپ کا بل زیادہ تر درست ہے، لیکن کچھ چیزیں دیکھنے والی ہیں۔",
    "possible-overcharge": `آپ کا بل ٹیرف سے تقریباً ${rs(audit.overchargeEstimate)} زیادہ لگتا ہے۔`,
    "possible-undercharge": "آپ کا بل ٹیرف سے کم لگتا ہے؛ فرق بعد میں لگ سکتا ہے۔",
  };
  const save = audit.slabSaving;
  return {
    headlineEn: verdictEn[audit.verdict],
    headlineUr: verdictUr[audit.verdict],
    summaryEn: `You used ${e.units} units, billed in the ${e.category} ${e.slab.from}-${e.slab.to === Infinity ? "plus" : e.slab.to} slab. The energy charge is ${rs(e.energy.total)} and the tariff total before taxes is ${rs(e.total)}.`,
    summaryUr: `آپ نے ${e.units} یونٹ استعمال کیے۔ بجلی کی قیمت ${rs(e.energy.total)} اور ٹیکس سے پہلے کل ${rs(e.total)} بنتی ہے۔`,
    tipEn: save ? `Using ${save.unitsToCut} fewer units (${save.targetUnits} or less) would have saved about ${rs(save.savings)}.` : "Keep an eye on your units each week to stay in a cheaper slab.",
    tipUr: save ? `${save.unitsToCut} یونٹ کم استعمال کرنے سے تقریباً ${rs(save.savings)} کی بچت ہوتی۔` : "ہر ہفتے میٹر دیکھیں تاکہ سستے سلیب میں رہیں۔",
    source: "fallback",
  };
}
