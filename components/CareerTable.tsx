"use client";

import Link from "next/link";
import { ViewTransition, startTransition, useEffect, useMemo, useRef } from "react";
import { count, signed } from "@/lib/format";
import { matches } from "@/lib/names";
import { oldTeamName, teamFor } from "@/lib/teams";
import type { CareerRow } from "@/lib/types";
import { Face, TeamLogo } from "./Face";
import { PlayerLink } from "./PlayerLink";
import { LinkWatch } from "./rowLink";
import { SearchBox, useTable } from "./useTable";

export function CareerTable({ rows }: { rows: CareerRow[] }) {
  const { query, setQuery, sort, setSort, limit, showMore, showAtLeast, link, setLink } = useTable<"glue">("careers", {
    key: "glue",
    desc: true,
  });
  const bottom = !sort.desc;
  const setBottom = (on: boolean) => startTransition(() => setSort({ key: "glue", desc: !on }));

  const found = useMemo(() => {
    const filtered = rows.filter((r) => matches(query, r.name));
    return bottom ? filtered.reverse() : filtered;
  }, [rows, query, bottom]);
  const visible = found.slice(0, limit);
  const scale = Math.max(1, rows[0]?.glue ?? 1, -(rows.at(-1)?.glue ?? 0));

  // A ?p=ID link marks the player's row and brings it into view.
  const marked = useRef<HTMLTableRowElement>(null);
  const onLink = ({ p }: { p: string | null }) => {
    if (p === link.p) return;
    const at = found.findIndex((r) => r.id === p);
    if (at < 0) return;
    showAtLeast(at + 1);
    setLink({ p, game: null });
  };
  useEffect(() => {
    // On Back the browser has already returned to the reader's place.
    if (link.p && window.scrollY === 0) marked.current?.scrollIntoView({ block: "center" });
  }, [link.p]);

  return (
    <section className="board-section">
      <LinkWatch onChange={onLink} />
      <div className="board-tools">
        <div className="toggle" role="group" aria-label="Order">
          <button type="button" aria-pressed={!bottom} onClick={() => setBottom(false)}>
            Highest
          </button>
          <button type="button" aria-pressed={bottom} onClick={() => setBottom(true)}>
            Lowest
          </button>
        </div>
        <SearchBox value={query} onChange={setQuery} label="Player" />
      </div>

      <ViewTransition update="swap" default="none">
      <div className="table-scroll">
        <table className="board board-careers board-fold">
          <thead>
            <tr>
              <th scope="col" className="num col-rank">
                #
              </th>
              <th scope="col" className="col-name">
                Player
              </th>
              <th scope="col" className="num">
                Career GLUE
              </th>
              <th scope="col" className="col-strip">
                <span className="sr-only">Career total, drawn to scale</span>
              </th>
              <th scope="col" className="num">
                Seasons
              </th>
              <th scope="col">Span</th>
              <th scope="col" className="num">
                Per season
              </th>
              <th scope="col" className="num">
                Best season
              </th>
              <th scope="col">Teams</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id} ref={r.id === link.p ? marked : undefined} data-open={r.id === link.p || undefined}>
                <td className="num col-rank">{count(r.rank)}</td>
                <th scope="row" className="col-name">
                  <span className="who">
                    <Face id={r.id} name={r.name} size={28} />
                    <span className="who-text">
                      <PlayerLink id={r.id}>{r.name}</PlayerLink>
                      <span className="who-team">
                        {r.seasons} {r.seasons === 1 ? "season" : "seasons"}, {signed(r.avg)} each
                      </span>
                    </span>
                  </span>
                </th>
                <td className={`num col-glue ${r.glue < 0 ? "down" : ""}`}>{signed(r.glue)}</td>
                <td className="col-strip">
                  <span className="strip" aria-hidden="true">
                    <i className="bar bar-down" style={{ width: r.glue < 0 ? `${(-r.glue / scale) * 100}%` : 0 }} />
                    <i className="bar bar-up" style={{ width: r.glue > 0 ? `${(r.glue / scale) * 100}%` : 0 }} />
                  </span>
                </td>
                <td className="num">{r.seasons}</td>
                <td className="col-team">{r.first === r.last ? r.first : `${r.first} to ${r.last}`}</td>
                <td className={`num ${r.avg < 0 ? "down" : ""}`}>{signed(r.avg)}</td>
                <td className="num">
                  <Link href={`/season/${r.best.season}`}>{r.best.season}</Link> {signed(r.best.glue)}
                </td>
                <td className="col-team">
                  <span className="team-run">
                    {r.teams.map((t) => (
                      <span key={t} className="with-logo">
                        <TeamLogo code={t} size={20} />
                        {teamFor(t) ? <span className="sr-only">{t}</span> : oldTeamName(t)}
                      </span>
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <p className="empty">No player matches “{query}”</p>}
        {limit < found.length && (
          <button type="button" className="show-more" onClick={showMore}>
            Show more
            <span className="meta">
              {limit} of {count(found.length)}
            </span>
          </button>
        )}
      </div>
      </ViewTransition>
    </section>
  );
}
