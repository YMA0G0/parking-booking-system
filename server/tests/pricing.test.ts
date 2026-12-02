import { describe, expect, it } from "vitest";
import { calculateBillableDays, calculateFinalCost } from "../src/modules/pricing/pricing.service.js";

describe("pricing", () => {
  it.each([
    [61, 1], [3600, 1], [86_400, 1], [86_401, 2], [172_800, 2], [172_801, 3],
  ])("%i seconds -> %i billable day(s)", (sec, days) => expect(calculateBillableDays(sec)).toBe(days));

  it("uses the rate passed in (the saved booking rate)", () => {
    expect(calculateFinalCost(86_401, 10)).toEqual({ billableDays: 2, finalCost: 20 });
    expect(calculateFinalCost(86_401, 25)).toEqual({ billableDays: 2, finalCost: 50 });
  });
  it("rejects non-integer / negative durations", () => {
    expect(() => calculateBillableDays(1.5)).toThrow();
    expect(() => calculateBillableDays(-1)).toThrow();
  });
});
