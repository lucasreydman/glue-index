"use client";

import { ViewTransition, useMemo } from "react";
import { COMPONENTS } from "@/lib/formula";
import { CREDIT_INDEXES, DEBIT_INDEXES, componentValue, count, signed } from "@/lib/format";
import { matches } from "@/lib/names";
import { PlayerLink } from "./PlayerLink";
import { MoreRows, SearchBox, SortHeader, sortRows, useTable } from "./useTable";

export type BoardRow = {
  rank: number;
  id: string;
  name: string;
  team: string;
  where: string;
  min: number;
  gp: number;
  glue: number;
  up: number;
  down: number;
  v: number[];
};

type SortKey = "glue" | "name" | "min" | "gp" | number;
type Props = { id: string; rows: BoardRow[]; kind: "night" | "season"; title: string };

const ORDER = [...CREDIT_INDEXES, ...DEBIT_INDEXES];

export function BoardTable({ id, rows, kind, title }: Props) {
  const { query, setQuery, sort, setSort, limit, showMore } = useTable<SortKey>(id, { key: "glue", desc: true });

  const scale = useMemo(() => rows.reduce((m, r) => Math.max(m, r.up, -r.down), 1), [rows]);

  const visible = useMemo(() => {
    const { key, desc } = sort;
    const value = (r: BoardRow) => (typeof key === "number" ? r.v[key] : r[key]);
    return sortRows(rows.filter((r) => matches(query, r.name, r.team)), value, desc);
  }, [rows, query, sort]);

  const header = (key: SortKey, label: string, title?: string, className?: string) => (
    <SortHeader key={key} id={key} label={label} title={title} className={className} sort={sort} onSort={setSort} />
  );

  const pct = (x: number) => `${Math.min(100, (Math.abs(x) / scale) * 100)}%`;

  return (
    <section className="board-section">
      <div className="board-tools">
        <h2 className="section-title">{title}</h2>
        <SearchBox value={query} onChange={setQuery} />
      </div>

      <ViewTransition update="swap" default="none">
      <div className="table-scroll">
        <table className="board">
          <thead>
            <tr className="board-groups">
              <td colSpan={kind === "season" ? 7 : 6} />
              <th scope="colgroup" colSpan={CREDIT_INDEXES.length} className="group group-credit">
                Credits
              </th>
              <th scope="colgroup" colSpan={DEBIT_INDEXES.length} className="group group-debit">
                Debits
              </th>
            </tr>
            <tr>
              <th scope="col" className="num col-rank">
                #
              </th>
              {header("name", "Player", undefined, "col-name")}
              {header("glue", "GLUE")}
              <th scope="col" className="col-strip">
                <span className="sr-only">Hurt and helped</span>
              </th>
              <th scope="col">{kind === "night" ? "Game" : "Team"}</th>
              {kind === "season" && header("gp", "GP", "Games played")}
              {header("min", "Min", "Minutes played")}
              {ORDER.map((i, n) =>
                header(
                  i,
                  COMPONENTS[i].short,
                  COMPONENTS[i].label,
                  n === 0 || n === CREDIT_INDEXES.length ? "num group-start" : "num",
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {visible.slice(0, limit).map((r) => (
              <tr key={r.id}>
                <td className="num col-rank">{r.rank}</td>
                <th scope="row" className="col-name">
                  <PlayerLink id={r.id}>{r.name}</PlayerLink>
                </th>
                <td className={`num col-glue ${r.glue < 0 ? "down" : ""}`}>{signed(r.glue)}</td>
                <td className="col-strip">
                  <span className="strip" aria-hidden="true">
                    <i className="bar bar-down" style={{ width: pct(r.down) }} />
                    <i className="bar bar-up" style={{ width: pct(r.up) }} />
                  </span>
                </td>
                <td className="col-team">{r.where}</td>
                {kind === "season" && <td className="num">{r.gp}</td>}
                <td className="num">{count(r.min)}</td>
                {ORDER.map((i, n) => (
                  <td
                    key={i}
                    className={`num ${r.v[i] === 0 ? "zero" : ""} ${
                      n === 0 || n === CREDIT_INDEXES.length ? "group-start" : ""
                    }`}
                  >
                    {componentValue(i, r.v[i])}
                  </td>
                ))}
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
