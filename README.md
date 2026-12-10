# EBIT Gap Finder

### Finds the revenue and margin gaps between a company's contracts and its books, and shows how much of the forecast EBIT is still reachable this quarter.

EBIT Gap Finder is a one-page web app for controllers and CFOs at quarter close. It compares contracts in the sales system (CRM) with what finance set up for billing (ERP), what was invoiced or accrued, and what each contract cost, then lists every gap in CHF with the action that still fixes it before the quarter closes. It was built in a team of two, a finance expert and an AI product expert (Maria Szelecka), in a 2-hour build window at the Light × Lovable × Google Finance Hackathon in Zürich (9.12.2026), where it won 1st prize. All data in the app is made up.

**[Open the live app](https://ebit-gap-finder.lovable.app/)**

**6 data sources · 6 gap rules · 8 sample contracts · 12 automated tests · built in 2 hours**

[Tour](#a-quick-look) · [Included](#what-is-included) · [How it works](#how-it-works) · [Decisions](#decisions-and-trade-offs) · [Limitations](#limitations) · [Run](#run-locally) · [Next steps](#next-steps)

![Dashboard with four figures (booked EBIT 55'000 CHF, reachable EBIT 215'000 CHF, forecast 260'000 CHF, remaining gap 45'000 CHF) above a waterfall chart that bridges from profit in the books to reachable profit, contract by contract](docs/assets/dashboard-kpis-and-ebit-bridge.jpg)

## The problem

At quarter close, booked EBIT is often well below the forecast submitted to management. The reasons are spread across systems: a renewal signed in the CRM but never billed, a price cut not applied in the ERP, an accrual nobody booked, a penalty clause nobody provisioned. Finding them by hand in Excel takes days, and the explanation reaches the CFO when it is too late to act.

## A quick look

| Findings, one row per gap | Contract margins against last year |
| --- | --- |
| ![Findings table listing six gaps by contract, with the amount that should be booked, the amount in the books, the effect on profit, the category (Opportunity or Risk), the action to take and the evidence](docs/assets/findings-table.jpg) | ![Contract margins table comparing each contract's revenue, costs and margin in the books, after fixes, and in the same quarter last year, with cost growth as market context](docs/assets/contract-margins.jpg) |

Screenshots are from a local run of this repository with the bundled sample data. The web fonts were not loaded in that run, so the typeface differs slightly from the live app.

## What is included

- **Six data sources**, loaded as CSV or Excel: CRM contracts, ERP contracts, revenue ledger (invoices and accruals), direct costs, budget and forecast, and market benchmarks. Each can be replaced or unloaded, and the analysis recalculates.
- **Six gap rules**, each with an action that is still possible before the quarter closes:
  - Contract missing in the finance system → billing
  - Renewal not invoiced → billing
  - Earned revenue not booked → accrual
  - Invoiced above or below the agreed price → credit note or top-up invoice
  - Revenue booked on an ended contract → reversal
  - Service-level penalty not booked → negotiation or provision
- **Four headline figures**: booked EBIT, reachable EBIT, forecast EBIT and the remaining gap.
- **A waterfall chart** from profit in the books to reachable profit, with forecast and budget lines.
- **Findings table** with expected vs booked amounts, effect on profit, category, action and evidence (document IDs or the CRM change note), filterable and exportable to CSV.
- **Contract margins** for the open quarter, in the books and after fixes, against the same quarter last year.
- **Market context**: cost growth compared with illustrative benchmarks such as cloud hosting prices.
- **CFO commentary**: an AI draft in five sections, written only on request, editable and marked for review.
- **Quarter selector**: a closed quarter (2025-Q3) shows where it landed, with no corrections.

## How it works

1. The six sources are parsed in the browser (Papa Parse for CSV, SheetJS for Excel).
2. One pure TypeScript module, `src/lib/finance.ts`, applies the rules per contract for the open quarter, calculates margins and builds the EBIT bridge.
3. The page renders the figures, chart and tables from that single result.
4. On request, a server function sends the result to a language model through the Lovable AI gateway, which writes the commentary.

**The arithmetic is never done by AI.** Every number on screen comes from the rules module. The model only turns those numbers into text, is told to name a source (contract ID or ledger document) for every point, and to write "needs confirmation" where the data does not prove a cause.

## Decisions and trade-offs

- **No double counting.** A contract that is missing in the ERP also has no invoice, so two rules could claim the same money. The rules are checked in a fixed order and only the first match counts for missing revenue. One franc of gap is counted once per contract.
- **Market data explains, it does not correct.** An earlier version treated "costs rising faster than the market" as a finding in the EBIT bridge. It was moved out: past cost increases cannot be fixed before quarter close, and mixing them in made the reachable EBIT look better than any real action could achieve. Market benchmarks now appear as context only.
- **Only actions that are still possible.** Each finding is labelled Billing, Bookkeeping or Negotiation. Closed quarters show no findings, because their books are final.
- **Deterministic first, AI last.** Keeping the calculations in one tested module means the figures, the chart, the tables and the AI input cannot disagree.

## How it was built

- Built with [Lovable](https://lovable.dev) during the hackathon. The code was generated by Lovable from prompts.
- Maria Szelecka framed the problem, wrote the specification and the Lovable prompts, defined the gap rules and the Opportunity/Risk logic, and reviewed the results. A finance expert co-designed the use case and checked the finance logic.
- Claude (Anthropic) helped plan the build, write the prompts and create the made-up sample datasets with planted issues.
- The test cases in `src/lib/finance.test.ts` encode the expected result for each planted issue.

## Limitations

This is a 2-hour hackathon prototype, not production software.

- **Sample data only.** Eight made-up contracts, one open quarter (2026-Q3) and one comparison quarter (2025-Q3). It has not been run on real company data.
- **The open quarter's dates are fixed in the code** (1 July to 30 September 2026). Another quarter needs a code change.
- **Six rules, simple cases.** No FX, discounts, partial-period billing, revenue-recognition timing or payment terms.
- **Booked EBIT is simplified**: revenue minus direct costs minus opex, with opex taken from the forecast submission rather than actuals.
- **Market benchmarks are a static, illustrative file**, not real market research.
- **Uploads live in the browser only.** They are lost on reload. There is no login, no roles and no audit trail of reviewed commentary.
- **The AI commentary needs Lovable Cloud.** It calls the Lovable AI gateway, which this copy does not include, so commentary does not work when run from this repository on its own.
- **This repository is a one-off copy of the Lovable project.** It is not connected to Lovable: changes made here do not reach the live app, and changes in Lovable do not appear here.

## Privacy and data

- All contracts, customers and amounts are invented. No real company, client or employer data is included.
- Uploaded files are processed in the browser and kept in page state only. Nothing is stored.
- The CFO commentary sends the analysis result (not the raw files) to a language model through the Lovable AI gateway, and only when the user clicks the button.
- The live app loads fonts from Google Fonts and is hosted by Lovable.

## Technology

- TanStack Start and TanStack Router, React 19, TypeScript, Vite
- Tailwind CSS 4, shadcn/ui components on Radix UI
- Recharts and a custom SVG waterfall chart
- Papa Parse (CSV) and SheetJS `xlsx` 0.18.5 (Excel)
- Lovable AI gateway (commentary), Supabase client set up by Lovable Cloud
- Vitest and Testing Library

## Publication and licensing

© 2026 Maria Szelecka. All rights reserved. The code is published for review as part of a portfolio. No licence to reuse, copy or redistribute it is granted.

Open-source libraries keep their own licences: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Run locally

Requirements: Node.js 22 and npm (or Bun).

```bash
git clone https://github.com/mariaszelecka/ebit-gap-finder.git
cd ebit-gap-finder
npm install --legacy-peer-deps   # or: bun install
npm run dev                      # opens on http://localhost:5173 with the sample data
npm test                         # runs the 12 tests
```

`--legacy-peer-deps` is needed with npm 10: a plain `npm install` stopped with a peer-dependency resolver error in testing.

## Configuration

The dashboard runs on the bundled sample data without any settings. Copy `.env.example` to `.env` only when connecting your own backend.

| Placeholder | Where | Purpose |
| --- | --- | --- |
| `YOUR_SUPABASE_PROJECT_ID` | `.env`, `supabase/config.toml` | Lovable Cloud / Supabase project |
| `YOUR_SUPABASE_PUBLISHABLE_KEY` | `.env` | Public client key for that project |
| `https://YOUR_PROJECT.example` | `.env` | Backend URL |

The AI commentary also needs a `LOVABLE_API_KEY`, which Lovable Cloud provides. It is never stored in this repository.

## Verification

Checked on 10 December 2026 against this repository's first commit:

- `npm test`: 12 of 12 tests pass. They cover each of the six planted findings with its CHF amount, the EBIT bridge (55'000 → 215'000 CHF against a 260'000 CHF forecast), that market trends never become findings, and that a closed quarter shows no corrections.
- `npm run dev` with the sample data: the dashboard, findings, contract margins and data-source views render, and the figures match the tests. The screenshots above come from this run.

Not checked: the AI commentary (needs the Lovable AI gateway), uploading replacement files, phone layouts, and the live app at the link above.

## Next steps

- **Market research agent** that sources and refreshes benchmarks (hosting prices, peer margins, inflation, FX) with citations, replacing the static file.
- **Live connections** to CRM, ERP and the ledger instead of file uploads, and quarter dates taken from the data.
- **More rules**: FX, discounts, partial periods, revenue-recognition timing.
- **Review workflow**: sign-in, saved analyses and an audit trail of accepted commentary.

## Relevant structure

```text
src/
  lib/finance.ts            # all gap rules, margins and the EBIT bridge (pure, tested)
  lib/finance.test.ts       # tests for each planted issue and the EBIT bridge
  lib/commentary.functions.ts  # server function that asks the AI for the CFO commentary
  data/sample-data.json     # the six made-up sample datasets
  routes/index.tsx          # the one-page dashboard: uploads, figures, tables, tabs
  components/waterfall.tsx  # EBIT bridge chart
  components/ui/            # shadcn/ui components generated by Lovable
  integrations/supabase/    # backend client set up by Lovable Cloud
docs/assets/                # screenshots used in this README
.env.example                # placeholder settings; real values are never committed
AGENTS.md                   # working rules for AI coding agents on this project
```
