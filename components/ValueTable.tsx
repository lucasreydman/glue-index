"use client";

import { ViewTransition, useMemo } from "react";
import { count, money, signed } from "@/lib/format";
import { matches } from "@/lib/names";
import { Face, TeamLogo } from "./Face";
import { PlayerLink } from "./PlayerLink";
import { MoreRows, SearchBox, SortHeader, sortRows, useTable } from "./useTable";

export type ValueRow = {
  rank: number;
  /** Rank on the full season board. */
  overall: number;
  id: string;
  name: string;
  team: string;
  min: number;
  glue: number;
  up: number;
  down: number;
  salary: number;
  aav: number;
  per: number;
};

type SortKey = "per" | "glue" | "salary" | "aav" | "min" | "name";

export function ValueTable({ id, rows }: { id: string; rows: ValueRow[] }) {
  const { query, setQuery, sort, setSort, limit, showMore } = useTable<SortKey>(id, { key: "per", desc: true });

  const scale = useMemo(() => rows.reduce((m, r) => Math.max(m, r.up, -r.down), 1), [rows]);
  const visible = useMemo(
    () => sortRows(rows.filter((r) => matches(query, r.name, r.team)), (r) => r[sort.key], sort.desc),
    [rows, query, sort],
  );

  const header = (key: SortKey, label: string, title?: string, className?: string) => (
    <SortHeader id={key} label={label} title={title} className={className} sort={sort} onSort={setSort} />
  );

  const pct = (x: number) => `${Math.min(100, (Math.abs(x) / scale) * 100)}%`;

  return (
    <section className="board-section">
      <div className="board-tools">
        <h2 className="section-title">Best value</h2>
        <SearchBox value={query} onChange={setQuery} />
      </div>

      <ViewTransition update="swap" default="none">
        <div className="table-scroll">
          <table className="board board-careers board-fold board-value">
            <thead>
              <tr>
                <th scope="col" className="num col-rank">
                  #
                </th>
                {header("name", "Player", undefined, "col-name")}
                {header("per", "GLUE per $1M", "GLUE divided by this season's salary in millions")}
                <th scope="col">Team</th>
                {header("min", "Min", "Minutes played")}
                {header("glue", "GLUE")}
                <th scope="col" className="col-strip">
                  <span className="sr-only">Hurt and helped</span>
                </th>
                <th scope="col" className="num" title="Rank among every qualified player">
                  Overall
                </th>
                {header("salary", "Salary", "This season's salary")}
                {header("aav", "AAV", "Average annual value over the listed years of the contract")}
              </tr>
            </thead>
            <tbody>
              {visible.slice(0, limit).map((r) => (
                <tr key={r.id}>
                  <td className="num col-rank">{r.rank}</td>
                  <th scope="row" className="col-name">
                    <span className="who">
                      <Face id={r.id} name={r.name} size={28} />
                      <span className="who-text">
                        <PlayerLink id={r.id}>{r.name}</PlayerLink>
                        <span className="who-team with-logo">
                          <TeamLogo code={r.team} size={14} />
                          {signed(r.glue)} for {money(r.salary)}
                        </span>
                      </span>
                    </span>
                  </th>
                  <td className="num col-glue">{signed(r.per)}</td>
                  <td className="col-team">
                    <span className="with-logo">
                      <TeamLogo code={r.team} size={18} />
                      {r.team}
                    </span>
                  </td>
                  <td className="num">{count(r.min)}</td>
                  <td className="num">{signed(r.glue)}</td>
                  <td className="col-strip">
                    <span className="strip" aria-hidden="true">
                      <i className="bar bar-down" style={{ width: pct(r.down) }} />
                      <i className="bar bar-up" style={{ width: pct(r.up) }} />
                    </span>
                  </td>
                  <td className="num">{r.overall}</td>
                  <td className="num">{money(r.salary)}</td>
                  <td className="num">{money(r.aav)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && <p className="empty">No player matches “{query}”</p>}
          <MoreRows limit={limit} total={visible.length} onMore={showMore} />
        </div>
      </ViewTransition>
    </section>
  );
}
