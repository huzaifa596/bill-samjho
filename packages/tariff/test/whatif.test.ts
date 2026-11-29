import { describe, expect, it } from "vitest";
import { protectedCliffCost, protectedEligibility, slabSaving } from "../src/index.js";
import { tariff } from "./fixtures.js";

describe("protected eligibility (6-month rule)", () => {
  it("eligible when the last 6 months are all at or below 200", () => {
    expect(protectedEligibility([150, 180, 200, 120, 100, 199, 400], tariff)).toEqual({ status: "eligible", months: 6 });
  });

  it("not eligible after a month above 200, and says how many clean months are still needed", () => {
    expect(protectedEligibility([150, 180, 210, 120, 100, 199], tariff)).toEqual({
      status: "not-eligible",
      lastExceededMonthsAgo: 3,
      units: 210,
      monthsStillNeeded: 4,
    });
  });

  it("unknown with less than 6 months of history", () => {
    expect(protectedEligibility([150, 180], tariff).status).toBe("unknown");
  });
});

describe("slab saving what-if", () => {
  it("unprotected 213 units: cutting 13 units drops to the 101-200 slab", () => {
    const s = slabSaving({ units: 213, category: "unprotected", sanctionedLoadKw: 1 }, tariff)!;
    expect(s.targetUnits).toBe(200);
    expect(s.unitsToCut).toBe(13);
    expect(s.current.total).toBe(7400.3); // 213 x 33.10 + 350
    expect(s.target.total).toBe(6082); // 200 x 28.91 + 300
    expect(s.savings).toBe(1318.3);
  });

  it("protected consumer at 213 units: staying at 200 keeps protected rates", () => {
    const s = slabSaving({ units: 213, category: "protected", sanctionedLoadKw: 1 }, tariff)!;
    expect(s.target.category).toBe("protected");
    expect(s.target.total).toBe(2655);
    expect(s.savings).toBe(4745.3);
  });

  it("no saving possible in the lowest slab", () => {
    expect(slabSaving({ units: 80, category: "protected", sanctionedLoadKw: 1 }, tariff)).toBeNull();
  });
});

describe("cost of losing protected status", () => {
  const history = [150, 160, 170, 180, 190, 170]; // average 170

  it("prices 6 months of typical usage at unprotected instead of protected rates", () => {
    // protected 170: 1054 + 70 x 13.01 + 300 = 2264.70; unprotected 170: 170 x 28.91 + 300 = 5214.70
    expect(protectedCliffCost(213, history, 1, tariff)).toEqual({
      typicalUnits: 170,
      perMonthExtra: 2950,
      months: 6,
      totalExtra: 17700,
    });
  });

  it("does not apply at or below 200 units, or when history is not protected", () => {
    expect(protectedCliffCost(200, history, 1, tariff)).toBeNull();
    expect(protectedCliffCost(213, [250, 160, 170, 180, 190, 170], 1, tariff)).toBeNull();
  });
});
