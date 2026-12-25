"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { type Compared, bridge, shortNames } from "@/lib/compare";
import { COMPONENTS } from "@/lib/formula";
import { componentValue, signed } from "@/lib/format";

/**
 * The gap as a staircase: it starts at a's score, every row moves it by what that column is
 * worth, and it lands on b's. Green steps go up, red steps go down.
 */
export function BridgeTable({ a, b }: { a: Compared; b: Compared }) {
  const [all, setAll] = useState(false);
  const { gap, main, rest, restGap, rounding } = bridge(a, b);
  const [nameA, nameB] = shortNames(a, b);

  type Row = { key: string; label: string; from?: string; to?: string; gap: number };
  const column = (s: { i: number; gap: number }): Row => ({
    key: COMPONENTS[s.i].key,
    label: COMPONENTS[s.i].label,
    from: componentValue(s.i, a.v[s.i]),
    to: componentValue(s.i, b.v[s.i]),
    gap: s.gap,
  });
  const rows = main.map(column);
  if (all) {
    rows.push(...rest.map(column));
    if (rounding !== 0) rows.push({ key: "rounding", label: "Rounding", gap: rounding });
  } else {
    rows.push({ key: "rest", label: "Everything else", gap: restGap });
  }

  // Where the staircase stands before each row, and after the last one.
  const start = Math.round(a.glue * 100);
  const stands = rows.reduce((at, r) => [...at, at.at(-1)! + r.gap], [start]);
  const low = Math.min(...stands);
  const span = Math.max(1, Math.max(...stands) - low);
  const at = (x: number) => ((x - low) / span) * 100;

  const end = (name: string, score: number, place: "start" | "end") => (
    <div className={`bridge-row bridge-end bridge-${place}`} role="row">
      <span role="cell" className="bridge-label">
        {name}
      </span>
      <span role="cell" className="bridge-track">
        <i className="bridge-mark" style={{ left: `${at(Math.round(score * 100))}%` }} />
      </span>
      <span role="cell" className={`num ${score < 0 ? "down" : "up"}`}>
        {signed(score)}
      </span>
    </div>
  );

  return (
    <section className="card bridge">
      <h2 className="section-title">
        From {nameA} to {nameB}
      </h2>
      <p className="form-note">
        Season counts, {nameA} then {nameB}, and what each difference is worth
      </p>
      <div role="table" aria-label={`The gap between ${a.name} and ${b.name}, column by column`}>
        {end(nameA, a.glue, "start")}
        {rows.map((r, n) => {
          const [x, y] = [at(stands[n]), at(stands[n + 1])];
          return (
            <div className="bridge-row" role="row" key={r.key}>
              <span role="cell" className="bridge-label">
                {r.label}
                {r.from !== undefined && (
                  <span className="num bridge-counts">
                    {r.from} <span aria-label="to">→</span> {r.to}
                  </span>
                )}
                {r.key === "rest" && <span className="bridge-counts num">{rest.length} more columns</span>}
              </span>
              <span role="cell" className="bridge-track">
                <i className="bridge-drop" style={{ left: `${x}%` }} />
                <i
                  className={`bridge-bar ${r.gap < 0 ? "bar-down" : "bar-up"}`}
                  style={{ left: `${Math.min(x, y)}%`, width: `max(2px, ${Math.abs(y - x)}%)` }}
                />
              </span>
              <span role="cell" className={`num ${r.gap < 0 ? "down" : "up"}`}>
                {signed(r.gap / 100)}
              </span>
            </div>
          );
        })}
        {end(nameB, b.glue, "end")}
        <div className="ledger-total" role="row">
          <span role="cell">Gap</span>
          <span role="cell" className="num">
            {signed(gap / 100)}
          </span>
        </div>
      </div>
      <button type="button" className="action open" aria-expanded={all} onClick={() => setAll(!all)}>
        {all ? "Show fewer" : "Show all 14 columns"}
        <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </section>
  );
}
