import { describe, expect, it } from "vitest";
import { auditBill, type BillInput } from "../src/index.js";
import { tariff } from "./fixtures.js";

const protectedHistory = [150, 160, 170, 180, 190, 170];
const codes = (bill: BillInput) => auditBill(bill, tariff).flags.map((f) => f.code);

describe("auditBill", () => {
  it("passes a correct protected bill", () => {
    const r = auditBill(
      {
        units: 150,
        previousReading: 1000,
        currentReading: 1150,
        category: "protected",
        sanctionedLoadKw: 1,
        history: protectedHistory,
        charges: { energy: 1704.5, fixed: 300 },
        currentBill: 2004.5,
      },
      tariff,
    );
    expect(r.verdict).toBe("looks-correct");
    expect(r.flags.filter((f) => f.severity !== "info")).toEqual([]);
    expect(r.overchargeEstimate).toBe(0);
  });

  it("catches a protected household billed at unprotected rates", () => {
    // 180 units, unprotected 101-200: 180 x 28.91 = 5203.80; protected: 1054 + 80 x 13.01 = 2094.80
    const r = auditBill(
      {
        units: 180,
        category: "unprotected",
        sanctionedLoadKw: 1,
        history: protectedHistory,
        charges: { energy: 5203.8, fixed: 300 },
      },
      tariff,
    );
    expect(r.expectedCategory).toBe("protected");
    expect(r.verdict).toBe("possible-overcharge");
    expect(r.overchargeEstimate).toBe(3109);
    expect(r.flags.map((f) => f.code)).toEqual(expect.arrayContaining(["CATEGORY_MISMATCH", "ENERGY_MISMATCH"]));
    // The 6-month rule is unverified, so the category flag is a warning, not an error.
    expect(r.flags.find((f) => f.code === "CATEGORY_MISMATCH")?.severity).toBe("warning");
  });

  it("explains a protected household crossing 200 units, with the cliff cost", () => {
    const r = auditBill(
      { units: 213, category: "unprotected", sanctionedLoadKw: 1, history: protectedHistory, charges: { energy: 7050.3, fixed: 350 } },
      tariff,
    );
    expect(r.expectedCategory).toBe("unprotected");
    expect(r.verdict).toBe("check");
    expect(r.flags.map((f) => f.code)).toContain("LOST_PROTECTED");
    expect(r.slabSaving?.savings).toBe(4745.3);
    expect(r.cliff?.totalExtra).toBe(17700);
  });

  it("flags meter readings that don't match the billed units", () => {
    expect(codes({ units: 150, previousReading: 1000, currentReading: 1140, category: "protected", charges: {} })).toContain(
      "READING_MISMATCH",
    );
  });

  it("applies the meter multiplier", () => {
    expect(
      codes({ units: 150, previousReading: 100, currentReading: 115, multiplier: 10, category: "protected", charges: {} }),
    ).not.toContain("READING_MISMATCH");
  });

  it("flags charge lines that don't add up to the current bill", () => {
    expect(
      codes({ units: 150, category: "protected", sanctionedLoadKw: 1, charges: { energy: 1704.5, fixed: 300, gst: 400 }, currentBill: 3000 }),
    ).toContain("TOTAL_MISMATCH");
  });

  it("ignores differences within the rounding tolerance", () => {
    const r = auditBill(
      { units: 150, category: "protected", sanctionedLoadKw: 1, history: protectedHistory, charges: { energy: 1707, fixed: 300 } },
      tariff,
    );
    expect(r.flags.map((f) => f.code)).not.toContain("ENERGY_MISMATCH");
  });

  it("warns on a usage spike and notes arrears", () => {
    const r = auditBill(
      {
        units: 260,
        category: "unprotected",
        history: [100, 110, 90, 100, 105, 230],
        charges: {},
        arrears: 1500,
      },
      tariff,
    );
    const found = r.flags.map((f) => f.code);
    expect(found).toContain("USAGE_SPIKE");
    expect(found).toContain("ARREARS");
  });

  it("flags a payable amount that isn't current bill + arrears", () => {
    expect(
      codes({ units: 150, category: "protected", charges: {}, currentBill: 2000, arrears: 500, totalPayable: 3000 }),
    ).toContain("PAYABLE_MISMATCH");
  });

  it("assumes unprotected, and says so, when nothing tells it the category", () => {
    const r = auditBill({ units: 150, charges: {} }, tariff);
    expect(r.expectedCategory).toBe("unprotected");
    expect(r.flags.map((f) => f.code)).toContain("ASSUMPTION");
  });
});
