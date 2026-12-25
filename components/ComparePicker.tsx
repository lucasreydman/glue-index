"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { signed } from "@/lib/format";
import { matches } from "@/lib/names";
import type { SeasonBoard } from "@/lib/types";
import { Face } from "./Face";

const SHOWN = 6;

type Props = {
  season: string;
  seasons: string[];
  load: (season: string) => Promise<SeasonBoard>;
  /** The player already on the other side, who cannot be picked for that season. */
  exclude: (season: string) => string | null;
  /** Put the cursor in the box: only when the reader opened this by hand. */
  focus: boolean;
  onPick: (id: string, season: string) => void;
  onClose: () => void;
};

/** Finds a qualified player in any season. */
export function ComparePicker({ season: start, seasons, load, exclude, focus, onPick, onClose }: Props) {
  const [season, setSeason] = useState(start);
  const [query, setQuery] = useState("");
  const [board, setBoard] = useState<SeasonBoard | null>(null);
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focus) input.current?.focus();
  }, [focus]);

  useEffect(() => {
    let here = true;
    load(season).then(
      (b) => {
        if (!here) return;
        setBoard(b);
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, [load, season]);

  const out = exclude(season);
  const found = (board?.players ?? []).filter((l) => l.id !== out && matches(query, l.name, l.team));
  const shown = found.slice(0, SHOWN);
  const ready = board?.season === season;

  return (
    <form
      className="compare-picker"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && query && shown[0]) onPick(shown[0].id, season);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="compare-find">
        <label className="search">
          <Search size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="sr-only">Player or team</span>
          <input
            ref={input}
            type="search"
            placeholder="Player or team"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            enterKeyHint="go"
          />
        </label>
        <label className="select">
          <span className="sr-only">Season</span>
          <select value={season} onChange={(e) => setSeason(e.target.value)}>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="step" aria-label="Close" onClick={onClose}>
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>
      <ul data-old={!ready || undefined}>
        {shown.map((l) => (
          <li key={l.id}>
            <button type="button" disabled={!ready} onClick={() => onPick(l.id, season)}>
              <Face id={l.id} name={l.name} size={32} />
              <span className="compare-found">{l.name}</span>
              <span className="runner-team">{l.team}</span>
              <span className={`num ${l.glue < 0 ? "down" : "up"}`}>{signed(l.glue)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="form-note" aria-live="polite">
        {failed
          ? `Could not load the ${season} scores`
          : ready && found.length === 0
            ? `Nobody by that name on the ${season} board`
            : ready && found.length > SHOWN
              ? `${found.length - SHOWN} more. Type a name`
              : ""}
      </p>
    </form>
  );
}
