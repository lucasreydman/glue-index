"use client";

import { ArrowUpRight, ChevronDown, X } from "lucide-react";
import { Fragment, ViewTransition, startTransition, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { COMPONENTS } from "@/lib/formula";
import { CREDIT_INDEXES, DEBIT_INDEXES, componentValue, count, signed, split } from "@/lib/format";
import { matches } from "@/lib/names";
import { type Scope, context, shareLink } from "@/lib/scope";
import { contributions } from "@/lib/score";
import type { Game, Line } from "@/lib/types";
import { Face, TeamLogo } from "./Face";
import { Ledger } from "./Ledger";
import { PlayerLink } from "./PlayerLink";
import { LinkWatch, type RowLink, openedHere, useRowJump, writeLink } from "./rowLink";
import { ShareButton } from "./ShareButton";
import { TeamLink } from "./TeamLink";
import { usePhone } from "./usePhone";
import { MoreRows, SearchBox, SortHeader, STEP, sortRows, useTable } from "./useTable";

/** A line without its contributions: the browser works those out from the counts. */
export type BoardRow = Omit<Line, "c" | "opp" | "home" | "salary" | "aav"> & {
  where: string;
  /** Rank on the full board, when this table shows part of one. */
  overall?: number;
};

type SortKey = "glue" | "name" | "min" | "gp" | number;
type Props = {
  id: string;
  rows: BoardRow[];
  kind: "night" | "season";
  title: string;
  mean: number[];
  sd: number[];
  /** The night's games. Empty on a season board. */
  games: Pick<Game, "id" | "home" | "away">[];
  scope: Scope;
};

const ORDER = [...CREDIT_INDEXES, ...DEBIT_INDEXES];
/** Rank, player and GLUE, then the column sorted by when that is another one. */
const PHONE_COLUMNS = 3;
/** What a phone shows of the board as it stands: the first ten, a button, and the last three. */
const HEAD = 10;
const TAIL = 3;

const folded = (row: HTMLElement | null) => row?.getClientRects().length === 0;
const leadMore = () => document.querySelector(".lead-more");

export function BoardTable({ id, rows, kind, title, mean, sd, games, scope }: Props) {
  const { query, setQuery, sort, setSort, limit, showMore, showAtLeast, link, setLink } = useTable<SortKey>(id, {
    key: "glue",
    desc: true,
  });
  const phone = usePhone();
  const section = useRef<HTMLElement>(null);
  const openRow = useRef<HTMLTableRowElement>(null);
  /** Where to take the reader once the rows are on the page. */
  const [target, setTarget] = useState<{ to: "row" | "table"; jump: boolean } | null>(null);

  const { parts, scale } = useMemo(() => {
    const parts = new Map(rows.map((r) => [r.id, split(contributions(r.v, mean, sd))]));
    const scale = [...parts.values()].reduce((m, p) => Math.max(m, p.up, -p.down), 1);
    return { parts, scale };
  }, [rows, mean, sd]);

  const gameOf = (team: string) => games.find((g) => g.home === team || g.away === team);
  const shown = games.find((g) => g.home === link.game);

  const list = (q: string, game?: Props["games"][number]) => {
    const { key, desc } = sort;
    const value = (r: BoardRow) => (typeof key === "number" ? r.v[key] : r[key]);
    const inGame = (r: BoardRow) => !game || r.team === game.home || r.team === game.away;
    return sortRows(rows.filter((r) => inGame(r) && matches(q, r.name, r.team)), value, desc);
  };
  const visible = list(query, shown);

  // The leader has the card above, so on a phone the untouched board starts at the second row.
  const untouched = !query && !shown && sort.key === "glue" && sort.desc;
  const short = untouched && limit <= STEP && visible.length > HEAD + TAIL;
  const tail = visible.length - TAIL;
  const drawn = visible.flatMap((r, i) => {
    const late = short && i >= HEAD && i < tail;
    if (i >= limit) return short && i >= tail ? [{ r, only: "only-phone" }] : [];
    return [{ r, only: late || (untouched && i === 0) ? "only-wide" : undefined }];
  });
  /** Puts the row at this place on the page, past the button if it is under it. */
  const uncover = (at: number) => showAtLeast(at < HEAD ? at + 1 : Math.max(at, STEP) + 1);

  /** Opens a player's row wherever it is: past the loaded rows, or outside the filters. */
  const reveal = (p: string, game: string | null, jump: boolean) => {
    let at = list(query, games.find((g) => g.home === game)).findIndex((r) => r.id === p);
    if (at < 0) {
      setQuery("");
      game = null;
      at = list("").findIndex((r) => r.id === p);
    }
    uncover(at);
    // Before the state changes, so the entry left behind remembers the table as it was.
    writeLink({ p, game }, jump && !link.p);
    setLink({ p, game });
    setTarget({ to: "row", jump });
  };

  const onLink = (asked: RowLink) => {
    const p = rows.some((r) => r.id === asked.p) ? asked.p : null;
    const game = games.some((g) => g.home === asked.game) ? asked.game : null;
    if (p && p !== link.p) return reveal(p, game, false);
    if (p === link.p && game === link.game) return;
    setLink({ p, game });
    if (game && game !== link.game) {
      setQuery("");
      setTarget({ to: "table", jump: false });
    }
  };

  useRowJump((p) => {
    if (rows.some((r) => r.id === p)) reveal(p, link.game, true);
  });

  // On a phone the leader's row is the card above, so his ledger opens there.
  const leads = link.p !== null && link.p === rows[0]?.id;
  useEffect(() => {
    if (leads && folded(openRow.current)) leadMore()?.setAttribute("open", "");
  }, [leads, phone]);

  // Phones and wide screens leave out different rows. The open one stays when the width changes.
  const keepOpenRow = useEffectEvent(() => {
    const at = visible.findIndex((r) => r.id === link.p);
    if (at >= 0) uncover(at);
  });
  useEffect(() => keepOpenRow(), [phone]);

  useEffect(() => {
    if (!target) return;
    const row = folded(openRow.current) ? leadMore()?.parentElement : openRow.current;
    const el = target.to === "row" ? row : section.current;
    const still = !target.jump || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ block: "start", behavior: still ? "instant" : "smooth" });
    if (target.jump) el?.querySelector("button")?.focus({ preventScroll: true });
  }, [target]);

  const toggle = (row: HTMLTableRowElement, player: string) => {
    const p = link.p === player ? null : player;
    const before = row.getBoundingClientRect().top;
    // Opening adds a step, so Back closes the ledger instead of leaving the page. Moving on to another keeps it at one.
    if (p) writeLink({ p }, !link.p);
    flushSync(() => setLink({ ...link, p }));
    // Closing a ledger higher up must not move the row under the reader's finger.
    window.scrollBy({ top: row.getBoundingClientRect().top - before, behavior: "instant" });
    if (p) return;
    if (!openedHere()) return writeLink({ p });
    // Closing by hand takes that step away again, without the jump to where the page was scrolled then.
    const { scrollX, scrollY } = window;
    window.addEventListener("popstate", () => requestAnimationFrame(() => window.scrollTo(scrollX, scrollY)), { once: true });
    window.history.back();
  };

  const showAll = () => {
    const { scrollX, scrollY } = window;
    flushSync(showMore);
    // The rows go in under the reader's finger. Browsers would rather hold on to the last three and jump to the end.
    window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
  };

  const header = (key: SortKey, label: string, title?: string, className = "num") => (
    <SortHeader
      key={key}
      id={key}
      label={label}
      title={title}
      className={key === sort.key ? `${className} col-sorted` : className}
      sort={sort}
      onSort={setSort}
    />
  );
  const cell = (key: SortKey) => (key === sort.key ? "num col-sorted" : "num");
  const groupStart = (n: number) => (n === 0 || n === CREDIT_INDEXES.length ? " group-start" : "");
  const byColumn = sort.key !== "glue" && sort.key !== "name";

  const pct = (x: number) => `${Math.min(100, (Math.abs(x) / scale) * 100)}%`;
  const columns = phone ? PHONE_COLUMNS + (byColumn ? 1 : 0) : ORDER.length + (kind === "season" ? 7 : 6);

  const detail = (r: BoardRow, only?: string) => {
    const game = gameOf(r.team);
    return (
      <tr className={`detail ${only ?? ""}`}>
        <td colSpan={columns} id={`ledger-${r.id}`}>
          <div className="detail-body">
            <p className="detail-context">
              {r.where} · {context(r, kind)}
            </p>
            <Ledger v={r.v} c={contributions(r.v, mean, sd)} glue={r.glue} />
            <div className="actions">
              <ShareButton {...shareLink(scope, r)} />
              {game && (
                <a className="action" href={`https://www.nba.com/game/${game.id}/box-score`} target="_blank" rel="noopener">
                  Box score
                  <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span className="sr-only"> on NBA.com, opens in a new tab</span>
                </a>
              )}
            </div>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <section className="board-section" ref={section}>
      <LinkWatch onChange={onLink} />
      <div className="board-tools board-tools-sort">
        <h2 className="section-title">{title}</h2>
        {shown && (
          <button
            type="button"
            className="chip"
            onClick={() => {
              // The open row can be further down the full table than it was in one game.
              uncover(list(query).findIndex((r) => r.id === link.p));
              setLink({ ...link, game: null });
              writeLink({ game: null });
            }}
          >
            <span className="sr-only">Show every game, not only </span>
            {shown.away} at {shown.home}
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
        {shown && (
          <span className="chip-teams">
            <TeamLink code={shown.away} logoOnly />
            <TeamLink code={shown.home} logoOnly />
          </span>
        )}
        <label className="select sort-select">
          <span>Sort by</span>
          <select
            value={sort.key}
            onChange={(e) => {
              const key = (Number.isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value)) as SortKey;
              startTransition(() => setSort({ key, desc: key !== "name" }));
            }}
          >
            <option value="glue">GLUE</option>
            <option value="name">Player</option>
            {kind === "season" && <option value="gp">Games played</option>}
            <option value="min">Minutes played</option>
            {[CREDIT_INDEXES, DEBIT_INDEXES].map((side, n) => (
              <optgroup key={n} label={n === 0 ? "Credits" : "Debits"}>
                {side.map((i) => (
                  <option key={i} value={i}>
                    {COMPONENTS[i].label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <SearchBox value={query} onChange={setQuery} />
      </div>

      <ViewTransition update="swap" default="none">
      <div className="table-scroll table-fold">
        <table className={`board board-open ${byColumn ? "by-column" : ""}`}>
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
              {header("glue", "GLUE", undefined, "num col-score")}
              <th scope="col" className="col-strip">
                <span className="sr-only">Hurt and helped</span>
              </th>
              <th scope="col" className="col-team">
                {kind === "night" ? "Game" : "Team"}
              </th>
              {kind === "season" && header("gp", "GP", "Games played")}
              {header("min", "Min", "Minutes played")}
              {ORDER.map((i, n) =>
                header(i, COMPONENTS[i].short, COMPONENTS[i].label, `num${groupStart(n)}`),
              )}
            </tr>
          </thead>
          <tbody>
            {drawn.map(({ r, only }, i) => {
              const open = r.id === link.p;
              const { up, down } = parts.get(r.id)!;
              return (
                <Fragment key={r.id}>
                  {short && i === Math.min(tail, limit) && (
                    <tr className="only-phone board-gap">
                      <td colSpan={columns}>
                        <button type="button" className="show-more" onClick={showAll}>
                          Show all {visible.length}
                        </button>
                      </td>
                    </tr>
                  )}
                  <tr
                    className={only}
                    ref={open ? openRow : undefined}
                    data-open={open || undefined}
                    onClick={(e) => {
                      // The whole row is a target for a finger. The button is the real control.
                      if ((e.target as Element).closest("a") || window.getSelection()?.toString()) return;
                      toggle(e.currentTarget, r.id);
                    }}
                  >
                    <td className="num col-rank">{r.rank}</td>
                    <th scope="row" className="col-name">
                      <span className="who">
                        <Face id={r.id} name={r.name} size={28} />
                        <span className="who-text">
                          <PlayerLink id={r.id}>{r.name}</PlayerLink>
                          <span className="who-team with-logo">
                            <TeamLogo code={r.team} size={14} />
                            {r.where}
                          </span>
                        </span>
                      </span>
                    </th>
                    <td className={`num col-glue ${r.glue < 0 ? "down" : ""}`}>
                      <button
                        type="button"
                        className="open"
                        aria-expanded={open}
                        aria-controls={open ? `ledger-${r.id}` : undefined}
                        aria-label={`${signed(r.glue)}, ledger for ${r.name}`}
                      >
                        {signed(r.glue)}
                        <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </td>
                    <td className="col-strip">
                      <span className="strip" aria-hidden="true">
                        <i className="bar bar-down" style={{ width: pct(down) }} />
                        <i className="bar bar-up" style={{ width: pct(up) }} />
                      </span>
                    </td>
                    <td className="col-team">
                      <span className="with-logo">
                        <TeamLogo code={r.team} size={18} />
                        {r.where}
                      </span>
                    </td>
                    {kind === "season" && <td className={cell("gp")}>{r.gp}</td>}
                    <td className={cell("min")}>{count(r.min)}</td>
                    {ORDER.map((i, n) => (
                      <td key={i} className={`${cell(i)}${r.v[i] === 0 ? " zero" : ""}${groupStart(n)}`}>
                        {componentValue(i, r.v[i])}
                      </td>
                    ))}
                  </tr>
                  {open && detail(r, only)}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {visible.length === 0 && <p className="empty">No player matches “{query}”</p>}
        <MoreRows limit={limit} total={visible.length} onMore={showMore} />
      </div>
      </ViewTransition>
    </section>
  );
}
