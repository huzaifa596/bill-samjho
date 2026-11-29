import { describe, expect, it } from "vitest";
import { computeCharges, parseTariff } from "../src/index.js";
import { rawTariff, tariff } from "./fixtures.js";

// Expected values are worked out by hand from S.R.O. 279(I)/2026, Annex-A-1.

describe("protected consumers (one previous slab benefit)", () => {
  it("150 units at 1 kW: 100 x 10.54 + 50 x 13.01, plus 300 fixed", () => {
    const c = computeCharges({ units: 150, category: "protected", sanctionedLoadKw: 1 }, tariff);
    expect(c.energy.lines).toEqual([
      { units: 100, ratePerKwh: 10.54, amount: 1054 },
      { units: 50, ratePerKwh: 13.01, amount: 650.5 },
    ]);
    expect(c.energy.total).toBe(1704.5);
    expect(c.fixed).toEqual({ sanctionedLoadKw: 1, ratePerKwMonth: 300, amount: 300 });
    expect(c.total).toBe(2004.5);
  });

  it("80 units at 2 kW stays in the first slab", () => {
    const c = computeCharges({ units: 80, category: "protected", sanctionedLoadKw: 2 }, tariff);
    expect(c.energy.lines).toHaveLength(1);
    expect(c.energy.total).toBe(843.2);
    expect(c.fixed?.amount).toBe(400);
    expect(c.total).toBe(1243.2);
  });

  it("exactly 100 units uses only the first slab rate", () => {
    const c = computeCharges({ units: 100, category: "protected", sanctionedLoadKw: 1 }, tariff);
    expect(c.energy.total).toBe(1054);
  });

  it("above 200 units is billed as unprotected, every unit at the 201-300 rate", () => {
    const c = computeCharges({ units: 201, category: "protected", sanctionedLoadKw: 1 }, tariff);
    expect(c.category).toBe("unprotected");
    expect(c.requestedCategory).toBe("protected");
    expect(c.energy.total).toBe(6653.1);
    expect(c.total).toBe(7003.1);
    expect(c.notes.join(" ")).toMatch(/protected rates do not apply/);
  });

  it("shows the 200-unit cliff: one extra unit costs thousands", () => {
    const at200 = computeCharges({ units: 200, category: "protected", sanctionedLoadKw: 1 }, tariff);
    const at201 = computeCharges({ units: 201, category: "protected", sanctionedLoadKw: 1 }, tariff);
    expect(at200.total).toBe(2655);
    expect(at201.total - at200.total).toBeCloseTo(4348.1, 2);
  });
});

describe("unprotected consumers (no slab benefit)", () => {
  it("250 units at 2 kW: all units at 33.10, fixed 350/kW", () => {
    const c = computeCharges({ units: 250, category: "unprotected", sanctionedLoadKw: 2 }, tariff);
    expect(c.energy.lines).toEqual([{ units: 250, ratePerKwh: 33.1, amount: 8275 }]);
    expect(c.fixed?.amount).toBe(700);
    expect(c.total).toBe(8975);
  });

  it("slab boundaries: 100 units vs 101 units", () => {
    expect(computeCharges({ units: 100, category: "unprotected" }, tariff).energy.total).toBe(2244);
    expect(computeCharges({ units: 101, category: "unprotected" }, tariff).energy.total).toBe(2919.91);
  });

  it("above 700 units at 3 kW", () => {
    const c = computeCharges({ units: 750, category: "unprotected", sanctionedLoadKw: 3 }, tariff);
    expect(c.energy.total).toBe(35400);
    expect(c.fixed?.amount).toBe(2025);
    expect(c.total).toBe(37425);
  });

  it("flags uncertain rates read from the blurry scan", () => {
    const c = computeCharges({ units: 650, category: "unprotected", sanctionedLoadKw: 1 }, tariff);
    expect(c.notes.join(" ")).toMatch(/uncertain/);
  });

  it("handles fractional sanctioned load", () => {
    const c = computeCharges({ units: 150, category: "unprotected", sanctionedLoadKw: 1.5 }, tariff);
    expect(c.fixed?.amount).toBe(450);
  });
});

describe("lifeline consumers", () => {
  it("40 units: 40 x 3.95, no fixed charge", () => {
    const c = computeCharges({ units: 40, category: "lifeline" }, tariff);
    expect(c.energy.total).toBe(158);
    expect(c.fixed?.amount).toBe(0);
    expect(c.total).toBe(158);
    expect(c.minimumChargeApplied).toBe(false);
  });

  it("80 units: no slab benefit, all at 7.74", () => {
    expect(computeCharges({ units: 80, category: "lifeline" }, tariff).energy.total).toBe(619.2);
  });

  it("minimum charge: Rs. 75 single-phase, Rs. 150 three-phase", () => {
    const single = computeCharges({ units: 10, category: "lifeline" }, tariff);
    expect(single.total).toBe(75);
    expect(single.minimumChargeApplied).toBe(true);
    expect(computeCharges({ units: 0, category: "lifeline", phase: "three" }, tariff).total).toBe(150);
  });

  it("above 100 units is billed as unprotected, with a note", () => {
    const c = computeCharges({ units: 120, category: "lifeline" }, tariff);
    expect(c.category).toBe("unprotected");
    expect(c.notes.join(" ")).toMatch(/lifeline/);
  });
});

describe("input handling", () => {
  it("without a sanctioned load, leaves the fixed charge out and says so", () => {
    const c = computeCharges({ units: 150, category: "unprotected" }, tariff);
    expect(c.fixed).toBeNull();
    expect(c.total).toBe(4336.5);
    expect(c.notes.join(" ")).toMatch(/Sanctioned load unknown/);
  });

  it("rejects negative or fractional units", () => {
    expect(() => computeCharges({ units: -1, category: "protected" }, tariff)).toThrow();
    expect(() => computeCharges({ units: 10.5, category: "protected" }, tariff)).toThrow();
  });

  it("rejects a tariff file with a gap between slabs", () => {
    const broken = structuredClone(rawTariff) as any;
    broken.sanctioned_load_below_5kw.unprotected.slabs[2].from = 205;
    expect(() => parseTariff(broken)).toThrow(/not contiguous/);
  });

  it("keeps the protected 6-month rule marked unverified until confirmed", () => {
    expect(tariff.protectedRule).toEqual({ maxUnits: 200, months: 6, verified: false });
  });
});
