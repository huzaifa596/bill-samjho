import { describe, expect, it } from "vitest";
import { forecastCycle } from "../src/index.js";

const start = { date: "2026-11-23", reading: 69229 };

describe("Slab Guard forecast", () => {
  it("projects a household heading over 200 units and says when", () => {
    // 80 units in 10 days = 8/day -> 80 + 8 x 20 = 240 by the end of a 30-day cycle
    const f = forecastCycle({ start, readings: [{ date: "2026-12-03", reading: 69309 }], limit: 200 });
    expect(f).toMatchObject({
      status: "will-cross",
      unitsSoFar: 80,
      daysElapsed: 10,
      daysLeft: 20,
      dailyRate: 8,
      projectedUnits: 240,
      crossDate: "2026-12-18", // 120 more units at 8/day = 15 days
      dailyBudget: 6, // (200 - 80) / 20
      cycleEnd: "2026-12-23",
    });
  });

  it("is safe at a low rate and close within 10% of the limit", () => {
    expect(forecastCycle({ start, readings: [{ date: "2026-12-03", reading: 69279 }], limit: 200 }).status).toBe("safe"); // 150
    expect(forecastCycle({ start, readings: [{ date: "2026-12-03", reading: 69291 }], limit: 200 }).status).toBe("close"); // 186
  });

  it("uses the latest valid reading and ignores readings before the start", () => {
    const f = forecastCycle({
      start,
      readings: [
        { date: "2026-12-08", reading: 69329 },
        { date: "2026-11-20", reading: 69000 },
        { date: "2026-12-03", reading: 69279 },
      ],
      limit: 200,
    });
    expect(f.latest).toEqual({ date: "2026-12-08", reading: 69329 });
    expect(f.unitsSoFar).toBe(100);
  });

  it("reports crossed once the limit is passed", () => {
    const f = forecastCycle({ start, readings: [{ date: "2026-12-15", reading: 69440 }], limit: 200 });
    expect(f.status).toBe("crossed");
    expect(f.dailyBudget).toBe(0);
  });

  it("with no readings yet, gives the even daily budget", () => {
    const f = forecastCycle({ start, readings: [], limit: 200 });
    expect(f.status).toBe("no-data");
    expect(f.dailyBudget).toBe(6.6);
  });
});
