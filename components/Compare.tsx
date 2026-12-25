"use client";

import { ArrowLeftRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type Compared, comparePath, openingPair, result, settle } from "@/lib/compare";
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

type SideKey = "a" | "b";

export function Compare({ seasons }: { seasons: string[] }) {
  const params = useSearchParams();
  const [loaded, setLoaded] = useState<Record<string, SeasonBoard>>({});
  const [failed, setFailed] = useState(false);
  /** What the season menu shows while a choice is on its way: a season, or "" for two different ones. */
  const [wanted, setWanted] = useState<string | null>(null);
  /** Counts choices, so a slow answer to an older one is dropped. */
  const turn = useRef(0);
  const [picking, setPicking] = useState<SideKey | null>(null);

  const known = (s: string | null) => (s && seasons.includes(s) ? s : null);
  const season = known(params.get("season")) ?? seasons[0];
  const bseason = known(params.get("bseason")) ?? season;
  const unknown = [params.get("season"), params.get("bseason")].filter((s) => s && !known(s));
  const boardA = loaded[season];
  const boardB = loaded[bseason];

  const fetchBoards = async (...wanted: string[]) => {
    const got = await Promise.all(wanted.map(load));
    setLoaded((l) => ({ ...l, ...Object.fromEntries(got.map((b) => [b.season, b])) }));
  };

  useEffect(() => {
    let here = true;
    Promise.all([load(season), load(bseason)]).then(
      (got) => {
        if (!here) return;
        setLoaded((l) => ({ ...l, ...Object.fromEntries(got.map((b) => [b.season, b])) }));
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, [season, bseason]);

  // Leaving the page is a choice too: its address is no longer this page's to change.
  useEffect(
    () => () => {
      turn.current++;
    },
    [],
  );

  const retry = () => fetchBoards(season, bseason).then(() => setFailed(false), () => {});

  if (failed && !(boardA && boardB)) {
    return (
      <div className="card compare-wait">
        <p>Could not load the {season} scores</p>
        <button type="button" className="action" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }
  if (!boardA || !boardB) return <CompareSkeleton />;

  // With nobody in the address, open on a pair worth arguing about.
  const bare = !params.get("a") && !params.get("b");
  const opening = bare ? openingPair(boardA.players) : null;
  const ids = { a: opening?.[0].id ?? params.get("a"), b: opening?.[1].id ?? params.get("b") };
  const find = (board: SeasonBoard, id: string | null) => board.players.find((l) => l.id === id);
  const lineA = find(boardA, ids.a);
  const lineB = find(boardB, ids.b);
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
  const same = ids.a !== null && ids.a === ids.b && season === bseason;
  const a: Compared | null = lineA ? { ...lineA, season } : null;
  const b: Compared | null = lineB ? { ...lineB, season: bseason } : null;
  const ready = a && b && !same;
  const inProgress = boardA.inProgress;
  const menu = wanted ?? (season === bseason ? season : "");
  // Someone who arrived with one player is here to pick the other.
  const open = picking ?? (ids.a && !ids.b ? "b" : ids.b && !ids.a ? "a" : null);

  const side = (key: SideKey, line: Line | undefined, other: Line | undefined, board: SeasonBoard) => (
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
            focus={picking !== null}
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
          {ready && (
            <ShareButton path={comparePath({ ...ids, season, bseason })} text={result(a, b, inProgress)} />
          )}
        </div>
        {failed && <p className="form-note">Could not load that season. Try again</p>}
      </div>

      {ready && <BridgeTable a={a} b={b} />}
    </div>
  );
}
