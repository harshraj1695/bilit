import { describe, it, expect } from "vitest";
import { allocate, tax, fiscalYear, parseMoney } from "../../src/shared/money";
describe("deterministic integer money", () => {
  it("allocates remainder with stable ties", () => {
    expect(allocate(2, [1, 1, 1])).toEqual([1, 1, 0]);
    expect(allocate(101, [100, 200, 300]).reduce((a, b) => a + b, 0)).toBe(101);
  });
  it("uses configured inclusive and exclusive rates", () => {
    expect(tax(11800, 1800, true, false)).toEqual({
      taxable: 10000,
      cgst: 900,
      sgst: 900,
      igst: 0,
      total: 11800,
    });
    expect(tax(10000, 1800, false, true).igst).toBe(1800);
    expect(tax(101, 500, false, false)).toEqual({
      taxable: 101,
      cgst: 3,
      sgst: 2,
      igst: 0,
      total: 106,
    });
  });
  it("honors India fiscal year at UTC boundary", () => {
    expect(fiscalYear(new Date("2026-03-31T18:29:59Z"))).toBe("25-26");
    expect(fiscalYear(new Date("2026-03-31T18:30:00Z"))).toBe("26-27");
  });
  it("parses without floating point multiplication", () => {
    expect(parseMoney("10.29")).toBe(1029);
    expect(() => parseMoney("1.999")).toThrow();
  });
});
