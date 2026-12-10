import type { Analysis } from "@/lib/finance";
import { chf } from "@/lib/finance";

/** EBIT bridge drawn as stock-market candles: green = profit added, red = profit lost. */
export function Waterfall({ analysis }: { analysis: Analysis }) {
  const k = analysis.kpis;
  let running = k.bookedEbit;
  type Step = {
    top: string;
    bottom: string;
    value: number;
    start: number;
    end: number;
    kind: string;
  };
  const move = (top: string, bottom: string, value: number, kind: string): Step => {
    const start = running;
    running += value;
    return { top, bottom, value, start, end: running, kind };
  };
  let steps: Step[];
  if (analysis.closed) {
    // A closed quarter has no fixes: show how revenue turned into final profit.
    running = 0;
    const opex = k.bookedRevenue - k.directCosts - k.bookedEbit;
    steps = [
      move("Revenue", "earned", k.bookedRevenue, "up"),
      move("Direct", "costs", -k.directCosts, "down"),
      move("Operating", "costs", -opex, "down"),
      {
        top: "Final",
        bottom: "profit",
        value: k.bookedEbit,
        start: 0,
        end: k.bookedEbit,
        kind: "end",
      },
    ];
  } else {
    steps = [
      {
        top: "Profit in",
        bottom: "the books",
        value: running,
        start: 0,
        end: running,
        kind: "total",
      },
      ...analysis.findings
        .filter((f) => f.impact > 0)
        .map((f) =>
          move(
            f.customer.split(" ")[0] || f.contract,
            f.actionType,
            f.category === "Opportunity" ? f.impact : -f.impact,
            f.category === "Opportunity" ? "up" : "down",
          ),
        ),
      {
        top: "Profit we",
        bottom: "can reach",
        value: k.reachable,
        start: 0,
        end: k.reachable,
        kind: "end",
      },
    ];
  }
  const all = [k.forecast, k.budgetEbit, ...steps.flatMap((s) => [s.start, s.end])];
  const max = Math.max(...all, 1) * 1.12;
  const min = Math.min(0, ...all);
  const H = 300,
    top = 20,
    bottom = 250;
  const y = (v: number) => bottom - ((v - min) / (max - min)) * (bottom - top);
  const left = 20,
    right = 960,
    slot = (right - left) / steps.length;
  const ticks = Array.from({ length: 5 }, (_, i) => (max / 4) * i);
  const wick = 8;
  return (
    <div className="chart-scroll">
      <svg
        className="waterfall candles"
        viewBox={`0 0 1040 ${H}`}
        role="img"
        aria-label={`Profit bridge from ${chf(k.bookedEbit)} CHF to ${chf(analysis.closed ? k.bookedEbit : k.reachable)} CHF`}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={left} x2={right} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={right + 8} y={y(v) + 4} className="axis-text">
              {chf(v / 1000)}k
            </text>
          </g>
        ))}
        {[
          { v: k.forecast, label: "Forecast", cls: "forecast" },
          { v: k.budgetEbit, label: "Budget", cls: "budget" },
        ].map((r, i, refs) => {
          const gap = Math.abs(y(refs[0]!.v) - y(refs[1]!.v));
          const ty = y(r.v) + (gap < 22 ? (r.v >= refs[1 - i]!.v ? -11 : 11) : 0);
          return (
            <g key={r.label}>
              <line x1={left} x2={right} y1={y(r.v)} y2={y(r.v)} className={`${r.cls}-line`} />
              <rect
                x={right + 2}
                y={ty - 10}
                width="76"
                height="20"
                rx="4"
                className={`price-tag tag-${r.cls}`}
              />
              <text x={right + 40} y={ty + 4} textAnchor="middle" className="price-tag-text">
                {r.label} {chf(r.v / 1000)}k
              </text>
            </g>
          );
        })}
        {steps.map((s, i) => {
          const cx = left + i * slot + slot / 2;
          const w = Math.min(46, slot * 0.5);
          const hi = y(Math.max(s.start, s.end)),
            lo = y(Math.min(s.start, s.end));
          return (
            <g key={i}>
              <line
                x1={cx}
                x2={cx}
                y1={hi - wick}
                y2={lo + wick}
                className={`wick candle-${s.kind}`}
              />
              <rect
                x={cx - w / 2}
                y={hi}
                width={w}
                height={Math.max(3, lo - hi)}
                rx="2"
                className={`candle-${s.kind}`}
              >
                <title>{`${s.top} ${s.bottom}: ${chf(s.value)} CHF`}</title>
              </rect>
              <text x={cx} y={hi - wick - 6} textAnchor="middle" className="bar-value">
                {s.kind === "up" ? "+" : s.kind === "down" ? "−" : ""}
                {chf(Math.abs(s.value))}
              </text>
              <text x={cx} y="272" textAnchor="middle" className="axis-text">
                {s.top}
              </text>
              <text x={cx} y="288" textAnchor="middle" className="axis-text">
                {s.bottom}
              </text>
              {i < steps.length - 1 && (
                <line
                  x1={cx + w / 2}
                  x2={cx + slot - w / 2}
                  y1={y(s.end)}
                  y2={y(s.end)}
                  className="connector-line"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
