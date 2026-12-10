import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import Papa from "papaparse";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Database,
  FileSpreadsheet,
  LoaderCircle,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Waterfall } from "@/components/waterfall";
import {
  analyze,
  chf,
  OPEN_PERIOD,
  periods,
  sampleData,
  sources,
  type Category,
  type Data,
  type Row,
  type Source,
} from "@/lib/finance";
import { writeCommentary } from "@/lib/commentary.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EBIT Gap Finder · Q3 2026 Financial Review" },
      {
        name: "description",
        content:
          "Reconcile contracts and financial books, quantify CHF revenue gaps and risks, and assess reachable EBIT for Q3 2026.",
      },
      { property: "og:title", content: "EBIT Gap Finder · Q3 2026 Financial Review" },
      {
        property: "og:description",
        content:
          "A source-backed financial review of revenue opportunities, contract margins, and forecast EBIT.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
const tabNames = [
  "Findings",
  "Contract margins",
  "Market context",
  "CFO commentary",
  "Data sources",
] as const;
const categories: Category[] = ["Opportunity", "Risk"];
const sectionNames = [
  "Executive summary",
  "Budget & forecast deviations",
  "Margins vs same quarter last year",
  "Risks to EBIT",
  "Prioritised opportunities",
];
const production = (s: Source) =>
  s === "crm_contracts"
    ? "CRM (e.g. Salesforce)"
    : s === "budget_forecast"
      ? "Forecast submission uploaded as Excel"
      : s === "market_benchmarks"
        ? "Static Excel file (market_benchmarks.xlsx)"
        : "ERP / finance system";
const pct = (n: number | null) => (n === null ? "—" : `${n.toFixed(1)}%`);
const pp = (n: number | null) => (n === null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)} pp`);
function Index() {
  const [data, setData] = useState<Data>(sampleData);
  const [ran, setRan] = useState(true);
  const [tab, setTab] = useState<(typeof tabNames)[number]>("Findings");
  const [filter, setFilter] = useState<Category | "All">("All");
  const [busy, setBusy] = useState<"analysis" | "market" | "commentary" | null>(null);
  const [sections, setSections] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>(sectionNames.map(() => "Needs review"));
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [uploadSource, setUploadSource] = useState<Source>("crm_contracts");
  const [period, setPeriod] = useState(OPEN_PERIOD);
  const analysis = useMemo(() => analyze(data, period), [data, period]);
  const closed = analysis.closed;
  const py = analysis.priorPeriod;
  const k = analysis.kpis;
  const callCommentary = useServerFn(writeCommentary);
  const shown = analysis.findings.filter((f) => filter === "All" || f.category === filter);
  async function run() {
    setBusy("analysis");
    setMessage("");
    await new Promise((r) => setTimeout(r, 650));
    setRan(true);
    setBusy(null);
    setTab("Findings");
  }
  async function commentary() {
    setBusy("commentary");
    setMessage("");
    try {
      const result = await callCommentary({
        data: {
          context: JSON.stringify({
            period,
            closedPeriod: closed,
            analysis,
            budgetForecast: data.budget_forecast,
            ledgerDocuments: data.ledger_revenue,
            marketBenchmarks: data.market_benchmarks,
          }),
        },
      });
      if (result.error) setMessage(result.error);
      else {
        const output = result.text.split("---SECTION---").map((s) => s.trim());
        setSections(
          sectionNames.map((_, i) => output[i] || "Needs confirmation: section not returned."),
        );
        setStatuses(sectionNames.map(() => "Needs review"));
      }
    } catch {
      setMessage("Could not write commentary. Your analysis is unchanged.");
    } finally {
      setBusy(null);
    }
  }
  async function upload(file: File) {
    try {
      let rows: Row[] = [];
      if (/\.xlsx?$/i.test(file.name)) {
        const XLSX = await import("xlsx");
        const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const name = book.SheetNames[0];
        if (!name || !book.Sheets[name]) throw new Error("No worksheet");
        rows = XLSX.utils.sheet_to_json<Row>(book.Sheets[name], { raw: false, defval: "" });
      } else {
        const parsed = Papa.parse<Row>(await file.text(), { header: true, skipEmptyLines: true });
        if (parsed.errors.length) throw new Error("Invalid CSV");
        rows = parsed.data;
      }
      const required = Object.keys(sampleData[uploadSource][0] || {});
      if (!rows.length || required.some((key) => !Object.hasOwn(rows[0] || {}, key)))
        throw new Error("Missing columns");
      setData((old) => ({ ...old, [uploadSource]: rows }));
      setRan(false);
      setSections([]);
      setMessage(`${file.name} loaded. Run Find EBIT gaps to refresh the review.`);
    } catch {
      setMessage(
        `Could not load ${file.name}. Use the same columns as the supplied ${uploadSource} sample.`,
      );
    }
  }
  function exportFindings() {
    const csv = Papa.unparse(
      analysis.findings.map((f) => ({
        contract: f.contract,
        customer: f.customer,
        finding: f.finding,
        expected_chf: f.expected,
        booked_chf: f.booked,
        ebit_impact_chf: f.impact,
        category: f.category,
        action_type: f.actionType,
        action: f.action,
        comment: f.comment,
      })),
    );
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `ebit-gap-findings-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark">
            <BarChart3 size={20} />
          </span>
          EBIT Gap Finder
        </div>
        <div className="header-end">
          <span className="header-label">FINANCE WORKSPACE</span>
          <span className="category category-opportunity">
            <ShieldCheck size={12} />
            Sample data
          </span>
          <div className="avatar" title="Finance workspace">
            CF
          </div>
        </div>
      </header>
      <main>
        <div className="title-row">
          <div>
            <div className="eyebrow">Quarterly performance review</div>
          </div>
          <div className="title-actions">
            <label className="period-pill">
              <CalendarDays size={15} />
              <span className="sr-only">Quarter</span>
              <select
                className="period-select"
                aria-label="Quarter"
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value);
                  setSections([]);
                  setFilter("All");
                }}
              >
                {periods(data).map((p) => (
                  <option key={p} value={p}>
                    {p.replace("-", " · ")} {p === OPEN_PERIOD ? "(closing now)" : "(closed)"}
                  </option>
                ))}
              </select>
            </label>
            <Button
              onClick={run}
              disabled={busy !== null || sources.some((s) => data[s].length === 0)}
              className="h-10"
            >
              {busy === "analysis" ? <LoaderCircle className="spin" /> : <Search />}Find EBIT gaps
            </Button>
          </div>
        </div>
        <div className="status-strip">
          <span className="status-dot" />
          {ran ? "Analysis complete" : "Analysis needs refresh"}
          <span className="separator">|</span>
          {sources.filter((s) => data[s].length).length} / 6 sources loaded
          <span className="separator">|</span>
          {closed ? "Closed quarter · final result" : "Quarter still open · fixes possible"}
          <span className="separator">|</span>Compared with {py}
          <span className="ml-auto hidden sm:block">All figures in CHF</span>
        </div>
        {message && (
          <div className="notice" role="status">
            {message}
          </div>
        )}
        <div className="kpi-grid">
          {(closed
            ? [
                {
                  label: "Final EBIT",
                  help: "Where the quarter landed",
                  value: k.bookedEbit,
                  note: "Closed · can no longer be changed",
                  icon: BarChart3,
                  featured: true,
                },
                {
                  label: "Forecast EBIT",
                  help: "What we promised",
                  value: k.forecast,
                  note: "Forecast submission",
                  icon: FileSpreadsheet,
                },
                {
                  label: "Budget EBIT",
                  help: "What we planned",
                  value: k.budgetEbit,
                  note: "Annual budget",
                  icon: FileSpreadsheet,
                },
                {
                  label: "Versus forecast",
                  help: k.gap > 0 ? "Missed by" : "Beat by",
                  value: Math.abs(k.gap),
                  note: `${((Math.abs(k.gap) / (k.forecast || 1)) * 100).toFixed(1)}% of forecast`,
                  icon: ArrowUpRight,
                  bad: k.gap > 0,
                  good: k.gap <= 0,
                },
              ]
            : [
                {
                  label: "Booked EBIT",
                  help: "Booked EBIT today",
                  value: k.bookedEbit,
                  note: "As recorded right now",
                  icon: BarChart3,
                },
                {
                  label: "Reachable EBIT",
                  help: "If all fixes are done",
                  value: k.reachable,
                  note: `+${chf(k.opportunity)} to win · −${chf(k.risk)} at risk`,
                  icon: TrendingUp,
                  featured: true,
                },
                {
                  label: "Forecast EBIT",
                  help: "What we promised",
                  value: k.forecast,
                  note: "Forecast submission",
                  icon: FileSpreadsheet,
                },
                {
                  label: "Remaining gap",
                  help: "Gap after all fixes",
                  value: Math.max(0, k.gap),
                  note:
                    k.gap < 0
                      ? `${chf(-k.gap)} above forecast`
                      : `${((k.gap / (k.forecast || 1)) * 100).toFixed(1)}% of forecast`,
                  icon: ArrowUpRight,
                  bad: k.gap > 0,
                },
              ]
          ).map((item) => (
            <div key={item.label} className={`kpi ${item.featured ? "featured" : ""}`}>
              <div className="kpi-label">
                <span>{item.label}</span>
                <item.icon size={14} />
              </div>
              <div
                className={`kpi-value ${"bad" in item && item.bad ? "negative" : ""} ${"good" in item && item.good ? "positive" : ""}`}
              >
                {ran ? chf(item.value) : "—"}
                <small>CHF</small>
              </div>
            </div>
          ))}
        </div>
        {ran && (
          <p className={`plain-summary ${closed ? "closed-banner" : ""}`}>
            {closed ? (
              <>
                <strong>{period} is closed.</strong> The quarter landed at{" "}
                <strong>{chf(k.bookedEbit)} CHF</strong> profit,{" "}
                {k.gap > 0
                  ? `${chf(k.gap)} CHF below the forecast`
                  : `${chf(-k.gap)} CHF above the forecast`}
                . Closed transactions are final, so there is nothing left to fix here; use it to
                learn for the current quarter.
              </>
            ) : (
              <>
                <strong>In plain words:</strong> today the books show{" "}
                <strong>{chf(k.bookedEbit)} CHF</strong> profit. By billing what is owed and
                correcting the books before closing, we can win{" "}
                <strong className="positive">+{chf(k.opportunity)} CHF</strong>, but{" "}
                <strong className="negative">−{chf(k.risk)} CHF</strong> must come out. That gets us
                to <strong>{chf(k.reachable)} CHF</strong>
                {k.gap > 0
                  ? `, still ${chf(k.gap)} CHF short of the forecast.`
                  : `, ${chf(-k.gap)} CHF above the forecast.`}
              </>
            )}
          </p>
        )}
        <section className="bridge-section">
          <div className="section-heading">
            <div>
              <h2 className="section-title">
                {closed ? "How the quarter landed" : "From profit today to profit we can reach"}
              </h2>
            </div>
            <div className="legend">
              <span className="legend-item">
                <i className="legend-dot dot-total" />
                Profit in the books
              </span>
              <span className="legend-item">
                <i className="legend-dot dot-opportunity" />
                Opportunity (win)
              </span>
              <span className="legend-item">
                <i className="legend-dot dot-risk" />
                Risk (loss)
              </span>
              <span className="legend-item">– – Forecast</span>
              <span className="legend-item">··· Budget</span>
            </div>
          </div>
          {ran ? (
            <Waterfall analysis={analysis} />
          ) : (
            <div className="empty-state">Run Find EBIT gaps to update your EBIT bridge.</div>
          )}
        </section>
        <nav className="workspace-tabs" aria-label="Financial review views">
          {tabNames.map((name) => (
            <Button
              key={name}
              variant="ghost"
              className={tab === name ? "active" : ""}
              onClick={() => setTab(name)}
            >
              {name}
              {name === "Findings" && <span className="count">{analysis.findings.length}</span>}
              {name === "Data sources" && <span className="count">6</span>}
            </Button>
          ))}
        </nav>
        <section className="workspace">
          {tab === "Findings" && (
            <>
              <div className="section-heading">
                <h2 className="section-title">
                  Findings <span className="count">{shown.length}</span>
                </h2>
                <div className="flex items-center gap-3">
                  <div className="filters">
                    {(["All", ...categories] as const).map((c) => (
                      <Button
                        key={c}
                        variant="ghost"
                        className={filter === c ? "active" : ""}
                        onClick={() => setFilter(c)}
                      >
                        {c}
                        {c !== "All" && (
                          <span>{analysis.findings.filter((f) => f.category === c).length}</span>
                        )}
                      </Button>
                    ))}
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    title="Export findings as CSV"
                    aria-label="Export findings as CSV"
                    onClick={exportFindings}
                  >
                    <ArrowDownToLine />
                  </Button>
                </div>
              </div>
              {ran && closed ? (
                <div className="empty-state">
                  <CheckCircle2 size={29} />
                  <strong>{period} is closed — nothing left to fix.</strong>
                  <p>
                    Closed transactions are final. Switch to {OPEN_PERIOD} to see what can still be
                    won.
                  </p>
                </div>
              ) : ran ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Contract / customer</th>
                        <th>Finding</th>
                        <th className="number">Should be CHF</th>
                        <th className="number">In the books CHF</th>
                        <th className="number">Effect on profit CHF</th>
                        <th>Category</th>
                        <th>What to do now</th>
                        <th>Evidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((f) => (
                        <tr key={f.id}>
                          <td>
                            <span className="contract-code">{f.contract}</span>
                            <span className="cell-sub customer-name">{f.customer}</span>
                          </td>
                          <td className="finding-name">{f.finding}</td>
                          <td className="number">{chf(f.expected)}</td>
                          <td className="number">{chf(f.booked)}</td>
                          <td
                            className={`number ${f.category === "Opportunity" ? "positive" : f.category === "Risk" ? "negative" : ""}`}
                          >
                            <strong>
                              {f.category === "Opportunity"
                                ? "+"
                                : f.category === "Risk"
                                  ? "−"
                                  : ""}
                              {chf(f.impact)}
                            </strong>
                          </td>
                          <td>
                            <span className={`category category-${f.category.toLowerCase()}`}>
                              {f.category}
                            </span>
                          </td>
                          <td>
                            <span className="action-type">{f.actionType}</span>
                            <span className="cell-sub">{f.action}</span>
                          </td>
                          <td className="comment-cell">{f.comment}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state">
                  Your sources have changed. Run Find EBIT gaps to refresh the findings.
                </div>
              )}
              <div className="table-footer">
                <span>
                  Each franc of a gap is counted once per contract. Only actions possible before
                  this quarter closes are listed.
                </span>
                <span>
                  {shown.length} findings · {analysis.margins.length} contracts reviewed
                </span>
              </div>
            </>
          )}
          {tab === "Contract margins" && (
            <>
              <div className="section-heading">
                <div>
                  <h2 className="section-title">Contract margins</h2>
                  <p className="section-subtitle">
                    {closed
                      ? `Final ${period} margins compared with the same quarter last year (${py}).`
                      : `"After fixes" = contract fee minus service-level penalty. Compared with the same quarter last year (${py}).`}
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th rowSpan={2}>Contract / customer</th>
                      <th colSpan={4} className="number">
                        {period} · In the books
                      </th>
                      <th colSpan={4} className="number">
                        {period} · {closed ? "Final" : "After fixes"}
                      </th>
                      <th colSpan={4} className="number">
                        {py}
                      </th>
                      <th className="number">Change</th>
                      <th rowSpan={2}>Market context</th>
                    </tr>
                    <tr>
                      {Array.from({ length: 3 }, (_, i) =>
                        ["Revenue", "Costs", "Margin CHF", "Margin %"].map((t) => (
                          <th key={`${i}-${t}`} className="number">
                            {t}
                          </th>
                        )),
                      )}
                      <th className="number">YoY pp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.margins.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <span className="contract-code">{m.id}</span>
                          <span className="cell-sub customer-name">{m.customer}</span>
                        </td>
                        {[m.booked, m.cost, m.margin].map((n, i) => (
                          <td className="number" key={`b${i}`}>
                            {chf(n)}
                          </td>
                        ))}
                        <td className="number">{pct(m.pct)}</td>
                        {[m.corrected, m.cost, m.correctedMargin].map((n, i) => (
                          <td className="number" key={`c${i}`}>
                            {chf(n)}
                          </td>
                        ))}
                        <td className="number">{pct(m.correctedPct)}</td>
                        {[m.pyRevenue, m.pyCost, m.pyMargin].map((n, i) => (
                          <td className="number" key={`y${i}`}>
                            {chf(n)}
                          </td>
                        ))}
                        <td className="number">{pct(m.pyPct)}</td>
                        <td
                          className={`number ${m.deltaPy !== null && m.deltaPy < 0 ? "negative" : m.deltaPy ? "positive" : ""}`}
                        >
                          {pp(m.deltaPy)}
                        </td>
                        <td className="cell-sub">
                          {m.growth === null
                            ? "—"
                            : `Costs ${m.growth > 0 ? "+" : ""}${m.growth.toFixed(1)}% YoY${m.aboveMarket ? " · above market trend, review next contract terms" : ""}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="table-footer">
                <span>
                  — means no revenue or no data for that quarter. Market context explains trends; it
                  is not a fix for the current quarter.
                </span>
                <span>Sources: CRM · ledger revenue · direct costs</span>
              </div>
            </>
          )}
          {tab === "Market context" && (
            <>
              <div className="section-heading">
                <div>
                  <h2 className="section-title">Market context</h2>
                  <p className="section-subtitle">
                    Static Excel file (market_benchmarks.xlsx) · sample data, illustrative
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Indicator</th>
                      <th className="number">Value</th>
                      <th>Source</th>
                      <th>How to read it</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.market_benchmarks.map((b) => (
                      <tr key={b["indicator"]}>
                        <td className="finding-name">{b["indicator"]}</td>
                        <td className="number">
                          {b["value"]}
                          {b["unit"]}
                        </td>
                        <td>{b["source"]}</td>
                        <td>{b["note"]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="notice">
                Context only. Market trends explain why costs or margins move, but they cannot be
                corrected in a running or closed quarter, so they are never counted as an
                opportunity or risk. Use them when renegotiating future contract terms. Sample data,
                illustrative.
              </div>
            </>
          )}
          {tab === "CFO commentary" && (
            <>
              <div className="section-heading">
                <div>
                  <h2 className="section-title">
                    <Sparkles size={17} />
                    CFO commentary
                  </h2>
                  <p className="section-subtitle">
                    Source-backed analysis · editable sections · review required before distribution
                  </p>
                </div>
                <Button onClick={commentary} disabled={!ran || busy !== null}>
                  {busy === "commentary" ? <LoaderCircle className="spin" /> : <Sparkles />}
                  {busy === "commentary" ? "Writing commentary…" : "Write CFO commentary"}
                </Button>
              </div>
              {busy === "commentary" && (
                <div className="agent-progress" role="status">
                  <LoaderCircle className="spin" size={20} />
                  <span>Reviewing findings, margins and forecast…</span>
                </div>
              )}
              {sections.length > 0 ? (
                <div className="commentary-grid">
                  {sectionNames.map((name, i) => (
                    <article key={name} className="commentary-card">
                      <div className="commentary-top">
                        <h3>
                          {i + 1}. {name}
                        </h3>
                        <div className="flex items-center gap-2">
                          <select
                            className="commentary-status"
                            aria-label={`${name} review status`}
                            value={statuses[i] || "Needs review"}
                            onChange={(e) =>
                              setStatuses((old) =>
                                old.map((s, j) => (j === i ? e.target.value : s)),
                              )
                            }
                          >
                            <option>Needs review</option>
                            <option>Accepted</option>
                          </select>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Copy section"
                            aria-label={`Copy ${name}`}
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(sections[i] || "");
                                setCopied(i);
                              } catch {
                                setMessage("Copy unavailable. Select and copy the text manually.");
                              }
                            }}
                          >
                            {copied === i ? <Check /> : <Copy />}
                          </Button>
                        </div>
                      </div>
                      <textarea
                        aria-label={name}
                        value={sections[i] || ""}
                        onChange={(e) =>
                          setSections((old) => old.map((s, j) => (j === i ? e.target.value : s)))
                        }
                      />
                    </article>
                  ))}
                </div>
              ) : (
                busy !== "commentary" && (
                  <div className="empty-state">
                    <FileSpreadsheet size={29} />
                    <strong>Your financial review, ready for a CFO perspective.</strong>
                    <p>No commentary generated yet.</p>
                  </div>
                )
              )}
            </>
          )}
          {tab === "Data sources" && (
            <>
              <div className="section-heading">
                <div>
                  <h2 className="section-title">Data sources</h2>
                  <p className="section-subtitle">Six uploaded sample files · {period} review</p>
                </div>
                <span className="category category-opportunity">
                  <CheckCircle2 size={12} />
                  {sources.filter((s) => data[s].length).length} sources loaded
                </span>
              </div>
              <div className="source-grid">
                {sources.map((s) => (
                  <article className="source-card" key={s}>
                    <div className="source-card-top">
                      <div className="source-icon">
                        {s === "budget_forecast" ? (
                          <FileSpreadsheet size={17} />
                        ) : (
                          <Database size={17} />
                        )}
                      </div>
                      <span
                        className={`category ${data[s].length ? "category-opportunity" : "category-risk"}`}
                      >
                        {data[s].length ? "Loaded" : "Not loaded"}
                      </span>
                    </div>
                    <div className="source-title">{s}</div>
                    <div className="source-production">
                      <strong>In production</strong>
                      <br />
                      {production(s)}
                      {s === "market_benchmarks" && (
                        <>
                          <br />
                          <span>Sample data – illustrative</span>
                        </>
                      )}
                    </div>
                    <div className="source-bottom">
                      <span className="section-subtitle">{data[s].length} rows</span>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title={`Unload ${s}`}
                          aria-label={`Unload ${s}`}
                          onClick={() => {
                            setData((old) => ({ ...old, [s]: [] }));
                            setRan(false);
                            setSections([]);
                          }}
                        >
                          <span aria-hidden>×</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setUploadSource(s);
                            uploadRef.current?.click();
                          }}
                        >
                          <Upload />
                          Replace
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                hidden
                ref={uploadRef}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file);
                  e.target.value = "";
                }}
              />
              <div className="notice">
                Prototype only: your files remain in this browser session and are not saved.
                Commentary sends the current review data to the AI service only when requested.
              </div>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setData(sampleData);
                  setRan(true);
                  setSections([]);
                  setMessage("Original sample data restored.");
                }}
              >
                Restore sample data
              </Button>
            </>
          )}
        </section>
        <footer className="app-footer">
          <span className="flex items-center gap-2">
            <ShieldCheck size={12} />
            EBIT Gap Finder <span>·</span> Sample-data prototype
          </span>
          <span>
            {period} <span className="mx-2">·</span> CHF <span className="mx-2">·</span> Review
            before posting adjustments
          </span>
        </footer>
      </main>
    </>
  );
}
