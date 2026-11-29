import { describe, expect, it } from "vitest";
import { adjustmentsFor, auditBill, type BillInput } from "../src/index.js";
import { rawAdjustments, tariff } from "./fixtures.js";

/**
 * Three real LESCO web bills for November 2026 (Lahore), anonymised: only units, loads and amounts are kept.
 * Printed values are from the bill; the itemised lines in comments are from each bill's QR breakdown.
 */
const months = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"];
const withMonths = (units: number[]) => months.map((month, i) => ({ month, units: units[i]! }));
const asInput = (b: Omit<BillInput, "history" | "monthlyHistory"> & { units12: number[] }): BillInput => {
  const monthlyHistory = withMonths(b.units12);
  const { units12: _u, ...rest } = b;
  return { ...rest, monthlyHistory, history: [...monthlyHistory].reverse().map((h) => h.units) };
};

const adj = adjustmentsFor(rawAdjustments, "2026-11");

// A: protected household, 74 units, 3 kW. QR: COE 780.05, FIX 600, FC 31.82, QTA 38.44, M-RENT 7.50,
//    E-DUTY 12.28, GST 265, FPA 428.48 (Sep-26 181 units x 2.3673), FPA-ED 6.43, FPA-GST 78 -> 2248.
const billA = asInput({
  billingMonth: "2026-11",
  units: 74,
  category: "protected",
  sanctionedLoadKw: 3,
  mdiKw: 3,
  previousReading: 69155,
  currentReading: 69229,
  units12: [78, 78, 196, 0, 80, 55, 52, 109, 146, 139, 181, 157],
  charges: { totalElectricity: 1886.29, netElectricity: 1886.29, taxes: 361.71 },
  currentBill: 2248,
  totalPayable: 2248,
});

// B: non-protected (5 months above 200 in the last 6), 125 units, 1 kW, no meter rent, arrears 8424.
const billB = asInput({
  billingMonth: "2026-11",
  units: 125,
  sanctionedLoadKw: 1,
  mdiKw: 1.091,
  previousReading: 65978,
  currentReading: 66103,
  units12: [144, 106, 95, 116, 148, 153, 211, 261, 231, 222, 212, 183],
  charges: { totalElectricity: 4884.29, netElectricity: 4884.29, taxes: 953.71 },
  currentBill: 5838,
  arrears: 8424,
  totalPayable: 14262,
});

// C: time-of-use (A-1b(03)T), 5 kW, MDI 2.501, 85 off-peak + 22 peak. QR: COE 3965.38 (34.53 x 85 + 46.85 x 22),
//    FIX 1688, FC 345.61, QTA 55.58, M-RENT 7.50, E-DUTY 60.32, GST 1102, FPA 849.86, FPA-ED 12.75, FPA-GST 155 -> 8242.
const billC = asInput({
  billingMonth: "2026-11",
  units: 107,
  sanctionedLoadKw: 5,
  mdiKw: 2.501,
  tou: { offPeakUnits: 85, peakUnits: 22 },
  units12: [82, 115, 72, 107, 163, 97, 334, 318, 328, 185, 359, 173],
  charges: { totalElectricity: 6911.93, netElectricity: 6911.93, taxes: 1330.07 },
  currentBill: 8242,
  totalPayable: 8242,
});

describe("real November 2026 LESCO bills are reproduced from the official tariff", () => {
  it("knows the November 2026 adjustments", () => {
    expect(adj).toEqual({ qtaPerKwh: 0.5194, fpa: { referenceMonth: "2026-09", ratePerKwh: 2.3673 } });
  });

  it("A: protected 74 units, every line", () => {
    const r = auditBill(billA, tariff, adj);
    expect(r.expectedCategory).toBe("protected");
    expect(r.fullBill!.lines).toEqual({
      energy: 779.96, // bill 780.05
      fixed: 600,
      fcSurcharge: 31.82,
      qta: 38.44,
      meterRent: 7.5,
      electricityDuty: 12.28,
      gst: 265,
      fpa: 428.48,
      fpaDuty: 6.43,
      fpaGst: 78,
    });
    expect(r.fullBill!.taxes).toBe(361.71);
    expect(Math.abs(r.fullBill!.currentBill - 2248)).toBeLessThanOrEqual(1);
    expect(r.verdict).toBe("looks-correct");
    expect(r.flags.map((f) => f.code)).toContain("BILL_REPRODUCED");
  });

  it("B: non-protected 125 units, picked from history, no meter rent", () => {
    const r = auditBill(billB, tariff, adj);
    expect(r.eligibility.status).toBe("not-eligible");
    expect(r.expectedCategory).toBe("unprotected");
    expect(r.fullBill!.lines.meterRent).toBe(0);
    expect(r.fullBill!.lines.fpa).toBe(501.87); // Sep-26 212 units
    expect(Math.abs(r.fullBill!.electricityCharges - 4884.29)).toBeLessThanOrEqual(1);
    expect(r.fullBill!.taxes).toBe(953.71);
    expect(Math.abs(r.fullBill!.currentBill - 5838)).toBeLessThanOrEqual(1);
    expect(r.flags.map((f) => f.code)).toEqual(expect.arrayContaining(["BILL_REPRODUCED", "ARREARS"]));
    expect(r.flags.map((f) => f.code)).not.toContain("PAYABLE_MISMATCH");
  });

  it("C: time-of-use 107 units", () => {
    const r = auditBill(billC, tariff, adj);
    expect(r.expected.isTou).toBe(true);
    expect(r.expected.energy.total).toBe(3965.75); // bill 3965.38
    expect(r.expected.fixed?.amount).toBe(1688.18); // bill 1688
    expect(r.fullBill!.lines).toMatchObject({ fcSurcharge: 345.61, qta: 55.58, electricityDuty: 60.32, gst: 1102, fpa: 849.86, fpaDuty: 12.75, fpaGst: 155 });
    expect(r.fullBill!.taxes).toBe(1330.07);
    expect(Math.abs(r.fullBill!.currentBill - 8242)).toBeLessThanOrEqual(1);
    expect(r.slabSaving).toBeNull();
    expect(r.cliff).toBeNull();
    expect(r.verdict).toBe("looks-correct");
  });

  it("catches a bill that is Rs. 300 higher than the rebuilt one", () => {
    const tampered = { ...billA, charges: { ...billA.charges, totalElectricity: 2186.29, netElectricity: 2186.29 }, currentBill: 2548, totalPayable: 2548 };
    const r = auditBill(tampered, tariff, adj);
    expect(r.verdict).toBe("possible-overcharge");
    expect(r.flags.find((f) => f.code === "BILL_MISMATCH")?.severity).toBe("error");
    expect(r.overchargeEstimate).toBeCloseTo(300, 0);
  });

  it("without the month's adjustments, checks only the tariff part and says so", () => {
    const r = auditBill(billA, tariff, null);
    expect(r.fullBill).toBeNull();
    expect(r.flags.map((f) => f.code)).toContain("PARTIAL_CHECK");
  });
});
