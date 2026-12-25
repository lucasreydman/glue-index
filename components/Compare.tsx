"use client";

import { ArrowLeftRight } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  COMPARE_TITLE,
  type Compared,
  type CompareBoard,
  compareBoard,
  comparePath,
  inOrder,
  openingPair,
  type Pair,
  pairPath,
  pairTitle,
  readPair,
  result,
  settle,
} from "@/lib/compare";
import { SITE_NAME } from "@/lib/meta";
import type { Line, SeasonBoard } from "@/lib/types";
import { BridgeTable } from "./BridgeTable";
import { ComparePicker } from "./ComparePicker";
import { CompareSide } from "./CompareSide";
import { ShareButton } from "./ShareButton";

/** Season boards already asked for. A failed one is forgotten, so it can be tried again. */
const boards = new Map<string, Promise<SeasonBoard>>();

function load(season: string): Promise<SeasonBoard> {
  let board = boards.get(season);
  if (!board) {
    board = fetch(`/data/season-${season}.json`).then((r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.json() as Promise<SeasonBoard>;
    });
    board.catch(() => boards.delete(season));
    boards.set(season, board);
  }
  return board;
}

export function CompareSkeleton() {
  return (
    <div className="compare" aria-hidden="true">
      <div className="card compare-wait" />
    </div>
  );
}

/** The pair changes without a new page, so the tab is renamed by hand. */
function nameTab(title: string) {
  document.title = `${title} · ${SITE_NAME}`;
}

type SideKey = "a" | "b";

type Boards = Record<string, CompareBoard>;

/**
 * The address says who is compared. When the server already knew them it sends `sent`, since Vercel does not
 * give a page drawn on request its own address, and `boards` with the two players.
 */
export function Compare({ seasons, sent = null, boards = {} }: { seasons: string[]; sent?: Pair | null; boards?: Boards }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [loaded, setLoaded] = useState(boards);
  const [failed, setFailed] = useState(false);
  /** What the season menu shows while a choice is on its way: a season, or "" for two different ones. */
  const [wanted, setWanted] = useState<string | null>(null);
  /** Counts choices, so a slow answer to an older one is dropped. */
  const turn = useRef(0);
  const [picking, setPicking] = useState<SideKey | null>(null);

  const known = (s: string | null) => (s && seasons.includes(s) ? s : null);
  const pair = readPair(pathname.split("/").slice(2)) ?? (pathname === "/compare" ? null : sent);
  const asked = pair ?? { a: params.get("a"), b: params.get("b"), season: params.get("season"), bseason: params.get("bseason") };
  const season = known(asked.season) ?? seasons[0];
  const bseason = known(asked.bseason) ?? season;
  const unknown = [asked.season, asked.bseason].filter((s) => s && !known(s));
  const boardA = loaded[season];
  const boardB = loaded[bseason];

  // With nobody in the address, open on a pair worth arguing about.
  const opening = !asked.a && !asked.b && boardA ? openingPair(boardA.players) : null;
  const ids = { a: opening?.[0].id ?? asked.a, b: opening?.[1].id ?? asked.b };
  const lineA = boardA?.players.find((l) => l.id === ids.a);
  const lineB = boardB?.players.find((l) => l.id === ids.b);
  const a: Compared | null = lineA ? { ...lineA, season } : null;
  const b: Compared | null = lineB ? { ...lineB, season: bseason } : null;
  const same = ids.a !== null && ids.a === ids.b && season === bseason;
  const ready = a && b && !same;
  const shown: Pair | null = ready ? { a: a.id, b: b.id, season, bseason } : null;

  // A finished pair moves to its own address, so copying it from the browser gives the right preview.
  const own = shown && !opening && unknown.length === 0 ? pairPath(shown) : null;
  const title = own && ready ? pairTitle(a, b) : COMPARE_TITLE;
  useEffect(() => {
    if (own && own !== pathname) window.history.replaceState(null, "", own);
    nameTab(title);
  }, [own, pathname, title]);

  const keep = (got: SeasonBoard[]) =>
    setLoaded((l) => ({ ...l, ...Object.fromEntries(got.map((b) => [b.season, compareBoard(b)])) }));
  const fetchBoards = async (...wanted: string[]) => keep(await Promise.all(wanted.map(load)));

  // Back brings the page as the server sent it: a board of two players, maybe not the ones now asked for.
  const lacks = (board: CompareBoard | undefined, id: string | null) =>
    !board || (id !== null && board.players.length < board.of && !board.players.some((l) => l.id === id));
  const missing = lacks(boardA, ids.a) || lacks(boardB, ids.b);
  useEffect(() => {
    if (!missing) return;
    let here = true;
    Promise.all([load(season), load(bseason)]).then(
      (got) => {
        if (!here) return;
        keep(got);
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, [season, bseason, missing]);

  // Leaving the page is a choice too: its address is no longer this page's to change.
  useEffect(
    () => () => {
      turn.current++;
    },
    [],
  );

  const retry = () => fetchBoards(season, bseason).then(() => setFailed(false), () => {});

  if (failed && missing) {
    return (
      <div className="card compare-wait">
        <p>Could not load the {season} scores</p>
        <button type="button" className="action" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }
  if (missing || !boardA || !boardB) return <CompareSkeleton />;

  const nameOf = (id: string | null) =>
    Object.values(loaded).flatMap((b) => b.players).find((l) => l.id === id)?.name;

  /** Loads what the new address needs first, so the old comparison stays up until the new one is ready. */
  const go = async (next: { a?: string | null; b?: string | null; season?: string; bseason?: string }) => {
    const to = { ...ids, season, bseason, ...next };
    const mine = ++turn.current;
    setWanted(to.season === to.bseason ? to.season : "");
    try {
      await fetchBoards(to.season, to.bseason);
      if (mine !== turn.current) return false;
      setFailed(false);
      window.history.replaceState(null, "", comparePath(to));
      return true;
    } catch {
      if (mine === turn.current) setFailed(true);
      return false;
    } finally {
      if (mine === turn.current) setWanted(null);
    }
  };

  const focusChange = (side: SideKey) => document.getElementById(`change-${side}`)?.focus({ preventScroll: true });
  const inProgress = boardA.inProgress;
  const menu = wanted ?? (season === bseason ? season : "");
  // Someone who arrived with one player is here to pick the other.
  const open = picking ?? (ids.a && !ids.b ? "b" : ids.b && !ids.a ? "a" : null);

  const side = (key: SideKey, line: Line | undefined, other: Line | undefined, board: CompareBoard) => (
    <CompareSide
      side={key}
      line={line}
      board={board}
      asked={ids[key] !== null}
      name={nameOf(ids[key])}
      ahead={Boolean(ready && line && other && line.glue > other.glue)}
      open={open === key}
      onChange={() => setPicking(picking === key ? null : key)}
    />
  );

  return (
    <div className="compare" data-busy={wanted !== null || undefined}>
      <div className="card compare-top">
        {unknown.length > 0 && (
          <p className="form-note compare-unknown">
            There are no {[...new Set(unknown)].join(" or ")} scores. This is {season}
          </p>
        )}
        <div className="compare-sides">
          {side("a", lineA, lineB, boardA)}
          {side("b", lineB, lineA, boardB)}
        </div>

        {open && (
          <ComparePicker
            key={open}
            season={open === "a" ? season : bseason}
            seasons={seasons}
            load={load}
            exclude={(s) => (open === "a" ? (s === bseason ? ids.b : null) : s === season ? ids.a : null)}
            onPick={async (id, s) => {
              const to = open === "a" ? { a: id, season: s, bseason } : { b: id, bseason: s };
              if (!(await go(to))) return;
              setPicking(null);
              focusChange(open);
            }}
            onClose={() => {
              setPicking(null);
              focusChange(open);
            }}
          />
        )}

        {ready && (
          <div className="compare-verdict" aria-live="polite">
            <p className="verdict">{settle(a, b, inProgress)}</p>
            {season !== bseason && <p className="form-note">Each score is relative to its own season</p>}
          </div>
        )}
        {same && <p className="compare-verdict">Same player on both sides. Change one to compare</p>}

        <div className="actions compare-actions">
          <label className="select">
            <span className="sr-only">Season for both players</span>
            <select
              value={menu}
              onChange={(e) => go({ season: e.target.value, bseason: e.target.value })}
            >
              {menu === "" && (
                <option value="" disabled>
                  Two seasons
                </option>
              )}
              {seasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="action"
            onClick={() => {
              setPicking(null);
              go({ a: ids.b, b: ids.a, season: bseason, bseason: season });
            }}
          >
            <ArrowLeftRight size={16} strokeWidth={1.5} aria-hidden="true" />
            Swap
          </button>
          {ready && shown && <ShareButton path={pairPath(inOrder(shown))} text={result(a, b, inProgress)} />}
        </div>
        {failed && <p className="form-note">Could not load that season. Try again</p>}
      </div>

      {ready && <BridgeTable a={a} b={b} />}
    </div>
  );
}
