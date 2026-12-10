import sample from "@/data/sample-data.json";

export type Row = Record<string, string>;
export type Source = keyof typeof sample;
export type Data = Record<Source, Row[]>;
export const sampleData: Data = sample;
export const sources = Object.keys(sample) as Source[];
export const num = (r: Row | undefined, key: string) => Number(r?.[key] || 0);
export const chf = (n: number) => Math.round(n).toLocaleString("de-CH").replaceAll("’", "'");
/** The quarter currently being closed; earlier quarters are final and cannot be adjusted. */
export const OPEN_PERIOD = "2026-Q3";
export type Category = "Opportunity" | "Risk";
export type ActionType = "Billing" | "Bookkeeping" | "Negotiation";
export type Finding = {
  id: string;
  contract: string;
  customer: string;
  finding: string;
  expected: number;
  booked: number;
  impact: number;
  category: Category;
  actionType: ActionType;
  action: string;
  comment: string;
};
export const priorYear = (period: string) => {
  const [y, q] = period.split("-");
  return `${Number(y) - 1}-${q}`;
};
/** Periods that can be reviewed: those with budget/forecast lines, newest first. */
export const periods = (d: Data) =>
  [...new Set(d.budget_forecast.map((r) => r["period"] || ""))].filter(Boolean).sort().reverse();

export function analyze(d: Data, period: string = OPEN_PERIOD) {
  const closed = period !== OPEN_PERIOD;
  const py = priorYear(period);
  const findings: Finding[] = [];
  const budget = (line: string, key: string) =>
    num(
      d.budget_forecast.find((r) => r["line"] === line && r["period"] === period),
      key,
    );
  const sum = (rows: Row[], id: string | null, p: string) =>
    rows
      .filter((r) => (id === null || r["contract_id"] === id) && r["period"] === p)
      .reduce((s, r) => s + num(r, "amount_chf"), 0);
  const benchmark = (text: string) =>
    num(
      d.market_benchmarks.find((r) => r["indicator"]?.includes(text)),
      "value",
    );
  const hosting = benchmark("Cloud hosting");
  const margins = d.crm_contracts.map((c) => {
    const id = c["contract_id"] || "";
    const booked = sum(d.ledger_revenue, id, period);
    const cost = sum(d.direct_costs, id, period);
    // Corrections are only possible in the quarter still being closed.
    const active =
      !closed &&
      (c["start_date"] || "") <= "2026-07-01" &&
      (c["end_date"] || "") >= "2026-09-30" &&
      c["status"] !== "ended";
    const expected = active ? num(c, "quarterly_fee_chf") : 0;
    const docs = d.ledger_revenue.filter((r) => r["contract_id"] === id && r["period"] === period);
    const erp = d.erp_contracts.find((r) => r["contract_id"] === id);
    const penalty =
      active &&
      c["sla_availability_actual_q3_pct"] &&
      num(c, "sla_availability_actual_q3_pct") < num(c, "sla_availability_committed_pct")
        ? (expected * num(c, "sla_penalty_pct_of_fee")) / 100
        : 0;
    const add = (
      finding: string,
      category: Category,
      impact: number,
      actionType: ActionType,
      action: string,
      comment: string,
    ) =>
      findings.push({
        id: `${id}-${findings.length}`,
        contract: id,
        customer: c["customer"] || "",
        finding,
        expected,
        booked,
        impact,
        category,
        actionType,
        action,
        comment,
      });
    const evidence =
      docs.map((r) => r["doc_id"]).join(", ") || "No invoice or accrual in the books";
    if (!closed) {
      // Mutually exclusive causes prevent counting the same missing revenue twice.
      if (active && !erp)
        add(
          "Contract missing in finance system",
          "Opportunity",
          Math.max(expected - booked, 0),
          "Billing",
          "Set up the contract in the ERP and invoice this quarter.",
          "Signed in CRM, not in the finance system.",
        );
      else if (active && erp?.["status"] === "ended")
        add(
          "Renewal not invoiced",
          "Opportunity",
          Math.max(expected - booked, 0),
          "Billing",
          "Invoice the renewed fee before the quarter closes.",
          "CRM shows a renewal; ERP still shows the contract as ended.",
        );
      else if (active && docs.length === 0)
        add(
          "Earned revenue not booked",
          "Opportunity",
          expected,
          "Bookkeeping",
          "Book an accrual for revenue already earned this quarter.",
          `Billing: ${c["billing"]}. ${evidence}.`,
        );
      else if (active && docs.some((r) => r["doc_type"] === "invoice")) {
        const invoiced = docs
          .filter((r) => r["doc_type"] === "invoice")
          .reduce((s, r) => s + num(r, "amount_chf"), 0);
        if (invoiced !== expected) {
          const over = invoiced > expected;
          add(
            over ? "Invoiced above agreed price" : "Price increase not invoiced",
            over ? "Risk" : "Opportunity",
            Math.abs(expected - invoiced),
            over ? "Bookkeeping" : "Billing",
            over
              ? "Issue a credit note so revenue matches the contract."
              : "Send a top-up invoice for this quarter.",
            `${evidence}; CRM: ${c["last_change"] || "contracted fee"}.`,
          );
        }
      }
      if (c["status"] === "ended" && booked > 0)
        add(
          "Revenue booked on ended contract",
          "Risk",
          booked,
          "Bookkeeping",
          "Reverse the revenue in this quarter's books.",
          `${evidence}; contract ended ${c["end_date"]}.`,
        );
      if (penalty > 0)
        add(
          "Service-level penalty not booked",
          "Risk",
          penalty,
          "Negotiation",
          "Negotiate a waiver with the customer; otherwise book a provision.",
          `Availability ${c["sla_availability_actual_q3_pct"]}% vs ${c["sla_availability_committed_pct"]}% promised; penalty ${c["sla_penalty_pct_of_fee"]}% of fee.`,
        );
    }
    const corrected = closed ? booked : expected - penalty;
    const percent = (r: number, k: number) => (r > 0 ? ((r - k) / r) * 100 : null);
    const pyRevenue = sum(d.ledger_revenue, id, py);
    const pyCost = sum(d.direct_costs, id, py);
    const growth = pyCost > 0 ? (cost / pyCost - 1) * 100 : null;
    const correctedPct = percent(corrected, cost);
    const pyPct = percent(pyRevenue, pyCost);
    return {
      id,
      customer: c["customer"] || "",
      service: c["service"] || "",
      booked,
      cost,
      margin: booked - cost,
      pct: percent(booked, cost),
      corrected,
      correctedMargin: corrected - cost,
      correctedPct,
      pyRevenue,
      pyCost,
      pyMargin: pyRevenue - pyCost,
      pyPct,
      deltaPy: correctedPct !== null && pyPct !== null ? correctedPct - pyPct : null,
      growth,
      /** Market context only: explains a trend, never a correctable gap. */
      aboveMarket: growth !== null && hosting > 0 && growth > 2 * hosting,
      penalty,
    };
  });
  const bookedRevenue = sum(d.ledger_revenue, null, period);
  const directCosts = sum(d.direct_costs, null, period);
  const bookedEbit = bookedRevenue - directCosts - budget("Opex", "forecast_submission_chf");
  const total = (c: Category) =>
    findings.filter((f) => f.category === c).reduce((s, f) => s + f.impact, 0);
  const opportunity = total("Opportunity");
  const risk = total("Risk");
  const reachable = bookedEbit + opportunity - risk,
    forecast = budget("EBIT", "forecast_submission_chf"),
    budgetEbit = budget("EBIT", "budget_chf");
  return {
    period,
    priorPeriod: py,
    closed,
    findings,
    margins,
    kpis: {
      bookedEbit,
      bookedRevenue,
      directCosts,
      opportunity,
      risk,
      reachable,
      forecast,
      budgetEbit,
      gap: forecast - reachable,
    },
  };
}
export type Analysis = ReturnType<typeof analyze>;
