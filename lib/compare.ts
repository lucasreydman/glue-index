// Two players' scores as a bridge: start at one score, add what each column is worth, end at the other.
// Works in hundredths, so the rows on screen add up to the gap on screen. Runs in the browser.
import { COMPONENTS, USAGE_INDEX } from "./formula.ts";
import type { Line } from "./types.ts";

export type Compared = Pick<Line, "id" | "name" | "glue" | "v" | "c" | "rankLow" | "rankHigh"> & { season: string };

/** One column, and how far it moves the score from a's towards b's, in hundredths. */
export type Step = { i: number; gap: number };

export type Bridge = {
  /** b's score minus a's, in hundredths. */
  gap: number;
  /** The columns that matter, largest first. */
  main: Step[];
  /** The small ones, folded into one row until asked for. */
  rest: Step[];
  /** What the folded row shows: whatever the main rows leave of the gap. */
  restGap: number;
  /** What rounding every column to two places leaves over. */
  rounding: number;
};

const MOST = 9;
const SMALL = 25;
const sum = (steps: Step[]) => steps.reduce((t, s) => t + s.gap, 0);

export function bridge(a: Compared, b: Compared): Bridge {
  const gap = Math.round(b.glue * 100) - Math.round(a.glue * 100);
  const steps = COMPONENTS.map((_, i) => ({ i, gap: Math.round((b.c[i] - a.c[i]) * 100) })).sort(
    (x, y) => Math.abs(y.gap) - Math.abs(x.gap) || x.i - y.i,
  );
  const big = steps.filter((s) => Math.abs(s.gap) >= SMALL).length;
  const main = steps.slice(0, Math.min(MOST, Math.max(3, big)));
  const rest = steps.slice(main.length);
  const restGap = gap - sum(main);
  return { gap, main, rest, restGap, rounding: restGap - sum(rest) };
}

/** "Curry", "Gilgeous-Alexander", "Porter" for Michael Porter Jr. */
export function lastName(name: string): string {
  return name.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/, "").replace(/^\S+\s+/, "");
}

/** What to call each side where space is short. */
export function shortNames(a: Compared, b: Compared): [string, string] {
  if (a.id === b.id) return [a.season, b.season];
  const short: [string, string] = [lastName(a.name), lastName(b.name)];
  return short[0] === short[1] ? [a.name, b.name] : short;
}

const PLAIN: Record<string, string> = { usg: "usage", blkd: "shots sent back", fg3m: "threes", ftm: "free throws" };

/** Why column i favours `up`. In one season more points means a higher or a lower count, so it can say which. */
function reason(i: number, up: Compared, other: Compared): string {
  const noun = PLAIN[COMPONENTS[i].key] ?? COMPONENTS[i].label.toLowerCase();
  if (up.season !== other.season) return noun;
  if (COMPONENTS[i].side === "credit") return `more ${noun}`;
  return i === USAGE_INDEX ? `lower ${noun}` : `fewer ${noun}`;
}

const list = (items: string[]) =>
  items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const fixed = (hundredths: number) => (Math.abs(hundredths) / 100).toFixed(2);

const CLOSE = 50;

/** Who is ahead and by how much. Also the text of a shared link. */
export function result(a: Compared, b: Compared, inProgress: boolean): string {
  const gap = Math.round(b.glue * 100) - Math.round(a.glue * 100);
  const [up, down] = gap >= 0 ? [b, a] : [a, b];
  const one = up.season === down.season;
  const when = one ? ` ${inProgress ? "so far " : ""}in ${up.season}` : "";
  if (up.id === down.id) {
    if (gap === 0) return `${up.name} had the same GLUE in ${up.season} and ${down.season}`;
    return `${up.name} has more GLUE in ${up.season} than in ${down.season}, by ${fixed(gap)}`;
  }
  const label = (l: Compared) => (one ? l.name : `${l.season} ${l.name}`);
  if (gap === 0) return `${label(up)} and ${label(down)} are dead level on GLUE${when}`;
  if (Math.abs(gap) < CLOSE) return `${label(up)} is only ${fixed(gap)} GLUE ahead of ${label(down)}${when}`;
  return `${label(up)} beats ${label(down)} by ${fixed(gap)} GLUE${when}`;
}

/** The result, then where the gap comes from and what the other side wins back. */
export function settle(a: Compared, b: Compared, inProgress: boolean): string {
  const { gap, main, rest } = bridge(a, b);
  const sign = gap >= 0 ? 1 : -1;
  const [up, down] = gap >= 0 ? [b, a] : [a, b];
  const size = Math.abs(gap);
  const steps = [...main, ...rest].map((s) => ({ i: s.i, gap: s.gap * sign }));
  const ahead = steps.filter((s) => s.gap > 0);
  const back = steps.find((s) => s.gap < 0);
  const [upName, downName] = shortNames(up, down);
  const text = [result(a, b, inProgress)];

  // Ranges are published only while the method passes its backtest.
  if (up.season === down.season && up.rankHigh !== undefined && down.rankLow !== undefined && down.rankLow <= up.rankHigh) {
    text.push("On the games played, that is too close to call");
  }

  if (size < CLOSE) {
    if (ahead[0]) text.push(`${upName} gains most from ${reason(ahead[0].i, up, down)}`);
  } else {
    let total = 0;
    const need = ahead.slice(0, 3).findIndex((s) => (total += s.gap) > size / 2) + 1;
    const top = ahead.slice(0, need || 2).map((s) => reason(s.i, up, down));
    if (need === 1 && ahead[0].gap >= size) {
      text.push(`${capital(top[0])} would be enough on ${ahead[0].i === USAGE_INDEX ? "its" : "their"} own`);
    } else if (need > 0) text.push(`Most of the gap is ${list(top)}`);
    else text.push(`The gap is spread out, with ${list(top)} the biggest parts`);
  }
  if (back && -back.gap >= Math.min(CLOSE, size / 2)) {
    const verb = size < CLOSE ? "gains" : "wins back";
    text.push(`${downName} ${verb} ${fixed(back.gap)} with ${reason(back.i, down, up)}`);
  }
  return `${text.join(". ")}.`;
}

/** The address of a comparison. The second season appears only when it differs. */
export function comparePath(side: { a?: string | null; b?: string | null; season: string; bseason?: string }): string {
  const q = new URLSearchParams();
  if (side.a) q.set("a", side.a);
  if (side.b) q.set("b", side.b);
  q.set("season", side.season);
  if (side.bseason && side.bseason !== side.season) q.set("bseason", side.bseason);
  return `/compare?${q}`;
}

/** The pair to open with: the season's leading scorer against its first in GLUE. */
export function openingPair<T extends { pts: number }>(players: T[]): [T, T] {
  const [first, ...others] = players;
  return [others.reduce((m, p) => (p.pts > m.pts ? p : m)), first];
}
