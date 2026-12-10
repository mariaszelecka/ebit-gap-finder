import { describe, it, expect } from "vitest";
import { analyze, sampleData } from "./finance";
const result = analyze(sampleData);
const find = (c: string, cat: string) =>
  result.findings.filter((f) => f.contract === c && f.category === cat).map((f) => f.impact);
describe("2026-Q3 (open quarter) EBIT gap rules", () => {
  it("finds missing accrual for active K03", () =>
    expect(find("K03", "Opportunity")).toEqual([90000]));
  it("identifies K06 missing in ERP without duplicate", () =>
    expect(find("K06", "Opportunity")).toEqual([60000]));
  it("invoices renewed K04 fee", () => expect(find("K04", "Opportunity")).toEqual([105000]));
  it("treats K02 overbilling as risk", () => expect(find("K02", "Risk")).toEqual([30000]));
  it("reverses K07 ended-contract revenue", () => expect(find("K07", "Risk")).toEqual([50000]));
  it("computes K05 SLA penalty at 10 percent, as a negotiation", () => {
    expect(find("K05", "Risk")).toEqual([15000]);
    expect(result.findings.find((f) => f.contract === "K05")?.actionType).toBe("Negotiation");
  });
  it("never turns market trends into findings", () =>
    expect(result.findings.some((f) => /market/i.test(f.finding))).toBe(false));
  it("bridges EBIT", () =>
    expect(result.kpis).toMatchObject({
      bookedEbit: 55000,
      opportunity: 255000,
      risk: 95000,
      reachable: 215000,
      forecast: 260000,
      budgetEbit: 290000,
      gap: 45000,
    }));
  it("compares with the same quarter last year", () => expect(result.priorPeriod).toBe("2025-Q3"));
});
describe("closed quarter 2025-Q3", () => {
  const closed = analyze(sampleData, "2025-Q3");
  it("is final: no corrections possible", () => {
    expect(closed.closed).toBe(true);
    expect(closed.findings).toEqual([]);
  });
  it("shows where the quarter landed", () =>
    expect(closed.kpis).toMatchObject({
      bookedEbit: 280000,
      reachable: 280000,
      forecast: 277000,
      budgetEbit: 282000,
    }));
});
