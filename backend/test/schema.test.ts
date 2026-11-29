import { describe, expect, it } from "vitest";
import { normalizeExtraction, toBillInput, toNumber, ValidationError } from "../src/extract/schema.js";
import { billIdFromKey } from "../src/lib/ids.js";

describe("toNumber", () => {
  it("reads the number formats printed on bills", () => {
    expect(toNumber(1234.5)).toBe(1234.5);
    expect(toNumber("1,234.50")).toBe(1234.5);
    expect(toNumber("Rs. 300")).toBe(300);
    expect(toNumber("(120)")).toBe(-120);
    expect(toNumber("85-")).toBe(-85);
    expect(toNumber("abc")).toBeNull();
    expect(toNumber(null)).toBeNull();
    expect(toNumber(Infinity)).toBeNull();
  });
});

describe("normalizeExtraction", () => {
  it("cleans untrusted model output", () => {
    const bill = normalizeExtraction({
      isElectricityBill: true,
      utility: "LESCO",
      billingMonth: "2026-10",
      dueDate: "2026-11-12",
      category: "Protected", // wrong case: not trusted
      sanctionedLoadKw: "2",
      phase: "single",
      units: "213",
      previousReading: 10450,
      currentReading: 10663,
      history: [{ month: "2026-09", units: "180" }, { month: "bad", units: 1 }, { month: "2026-08", units: 170 }],
      charges: { energy: "7,050.30", fixed: 350, gst: "1,245", other: [{ label: "Misc", amount: "10" }, { label: "", amount: 5 }] },
      uncertainFields: ["charges.gst"],
      name: "Should be ignored",
    });
    expect(bill.category).toBeNull();
    expect(bill.sanctionedLoadKw).toBe(2);
    expect(bill.units).toBe(213);
    expect(bill.history).toEqual([
      { month: "2026-09", units: 180 },
      { month: "2026-08", units: 170 },
    ]);
    expect(bill.charges.energy).toBe(7050.3);
    expect(bill.charges.gst).toBe(1245);
    expect(bill.charges.fca).toBeNull();
    expect(bill.charges.other).toEqual([{ label: "Misc", amount: 10 }]);
    expect(bill).not.toHaveProperty("name");
  });

  it("returns an empty bill for garbage input", () => {
    const bill = normalizeExtraction("nope");
    expect(bill.units).toBeNull();
    expect(bill.history).toEqual([]);
    expect(bill.isElectricityBill).toBe(true);
  });
});

describe("printed charge lines are mapped to fields by code", () => {
  it("maps the sample bill's lines, skipping late-payment lines", () => {
    const bill = normalizeExtraction({
      units: 213,
      chargeLines: [
        { label: "COST OF ELECTRICITY", amount: 7050.3 },
        { label: "FIXED CHARGES", amount: 700 },
        { label: "F.C SURCHARGE", amount: 687.99 },
        { label: "FUEL PRICE ADJUSTMENT", amount: -21.3 },
        { label: "ELECTRICITY DUTY", amount: 105.75 },
        { label: "GST", amount: 1515.06 },
        { label: "INCOME TAX", amount: 0 },
        { label: "CURRENT BILL", amount: 10037.8 },
        { label: "ARREARS", amount: 0 },
        { label: "PAYABLE WITHIN DUE DATE", amount: 10037.8 },
        { label: "LP SURCHARGE", amount: 705.03 },
        { label: "PAYABLE AFTER DUE DATE", amount: 10742.83 },
        { label: "Water conservancy", amount: 10 },
      ],
    });
    expect(bill.charges).toEqual({
      energy: 7050.3,
      fixed: 700,
      fcSurcharge: 687.99,
      fca: -21.3,
      qta: null,
      electricityDuty: 105.75,
      gst: 1515.06,
      incomeTax: 0,
      tvFee: null,
      other: [{ label: "Water conservancy", amount: 10 }],
    });
    expect([bill.currentBill, bill.arrears, bill.totalPayable]).toEqual([10037.8, 0, 10037.8]);
  });

  it("recognises common short labels", () => {
    const { charges } = normalizeExtraction({
      chargeLines: [
        { label: "E.DUTY", amount: 1 },
        { label: "QTR TARIFF ADJ", amount: 2 },
        { label: "FPA", amount: 3 },
        { label: "PTV FEE", amount: 35 },
        { label: "I.TAX", amount: 4 },
      ],
    });
    expect(charges).toMatchObject({ electricityDuty: 1, qta: 2, fca: 3, tvFee: 35, incomeTax: 4 });
  });
});

describe("toBillInput", () => {
  it("maps a confirmed bill to the engine input, history newest first without the bill's own month", () => {
    const input = toBillInput(
      normalizeExtraction({
        billingMonth: "2026-10",
        units: 213,
        category: "unprotected",
        sanctionedLoadKw: 1,
        history: [
          { month: "2026-05", units: 150 },
          { month: "2026-10", units: 213 },
          { month: "2026-09", units: 180 },
        ],
        charges: { energy: 7050.3, fixed: 350 },
        currentBill: 9000,
      }),
    );
    expect(input).toEqual({
      units: 213,
      category: "unprotected",
      sanctionedLoadKw: 1,
      history: [180, 150],
      charges: { energy: 7050.3, fixed: 350 },
      currentBill: 9000,
    });
  });

  it("requires units", () => {
    expect(() => toBillInput(normalizeExtraction({}))).toThrow(ValidationError);
  });
});

describe("billIdFromKey", () => {
  it("accepts only upload keys with a UUID", () => {
    expect(billIdFromKey("uploads/0b6f1f5e-4a43-4c7a-9a43-2f6f4c1e9d10.jpg")).toBe("0b6f1f5e-4a43-4c7a-9a43-2f6f4c1e9d10");
    expect(() => billIdFromKey("uploads/../secret.jpg")).toThrow();
    expect(() => billIdFromKey("other/0b6f1f5e-4a43-4c7a-9a43-2f6f4c1e9d10.jpg")).toThrow();
  });
});
