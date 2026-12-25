// Small numeric helpers shared by evidence.ts and settled.ts.
import { COMPONENTS, N_COMPONENTS, USAGE_INDEX } from "../../lib/formula.ts";
import type { ScorableNight } from "./pbp.ts";

export const WEIGHTS = COMPONENTS.map((c) => c.weight);

export const round = (x: number, places: number) => Math.round(x * 10 ** places) / 10 ** places;
export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Pearson correlation. */
export function corr(a: number[], b: number[]): number {
  const ma = mean(a);
  const mb = mean(b);
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += (a[i] - ma) * (b[i] - mb);
    aa += (a[i] - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  }
  return ab / Math.sqrt(aa * bb);
}

/** Seeded generator (mulberry32), so two builds of the same data print the same numbers. */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Weighted z-score sums for a pool of n rows laid out flat, scored against itself. */
export function scorePool(rows: Float64Array, n: number, weights = WEIGHTS): Float64Array {
  const glue = new Float64Array(n);
  for (let i = 0; i < N_COMPONENTS; i++) {
    let sum = 0;
    for (let p = 0; p < n; p++) sum += rows[p * N_COMPONENTS + i];
    const m = sum / n;
    let sq = 0;
    for (let p = 0; p < n; p++) sq += (rows[p * N_COMPONENTS + i] - m) ** 2;
    const sd = Math.sqrt(sq / (n - 1));
    if (!(sd > 0)) continue;
    for (let p = 0; p < n; p++) glue[p] += (weights[i] * (rows[p * N_COMPONENTS + i] - m)) / sd;
  }
  return glue;
}

/** Rank of each score, 1 for the highest. */
export function ranks(glue: Float64Array): Int32Array {
  const order = Array.from(glue.keys()).sort((a, b) => glue[b] - glue[a]);
  const out = new Int32Array(glue.length);
  order.forEach((p, i) => (out[p] = i + 1));
  return out;
}

/**
 * One player's games laid out flat, one row per game: seconds, then the components.
 * Usage is held as usage times seconds, so that totals can be rebuilt by adding rows.
 */
export type GameLog = { games: number; rows: Float64Array };
export const LOG_WIDTH = N_COMPONENTS + 1;

/** Every game of each listed player, in date order, however short the stint. */
export function gameLogs(nights: ScorableNight[], ids: string[]): GameLog[] {
  const rows = new Map<string, number[]>(ids.map((id) => [id, []]));
  for (const night of nights) {
    for (const p of night.players) {
      const log = rows.get(p.id);
      if (log) log.push(p.sec, ...p.v.map((x, i) => (i === USAGE_INDEX ? x * p.sec : x)));
    }
  }
  return ids.map((id) => {
    const r = Float64Array.from(rows.get(id)!);
    return { games: r.length / LOG_WIDTH, rows: r };
  });
}

/** Adds up the picked games into row p of `into`: raw totals, with usage weighted by minutes. */
export function addUp(log: GameLog, picks: ArrayLike<number>, into: Float64Array, p: number) {
  const at = p * N_COMPONENTS;
  into.fill(0, at, at + N_COMPONENTS);
  let sec = 0;
  for (let k = 0; k < picks.length; k++) {
    const g = picks[k] * LOG_WIDTH;
    sec += log.rows[g];
    for (let i = 0; i < N_COMPONENTS; i++) into[at + i] += log.rows[g + 1 + i];
  }
  into[at + USAGE_INDEX] = sec > 0 ? into[at + USAGE_INDEX] / sec : 0;
}

/**
 * Whether the stored nights hold every game of the season's qualified players, so the season
 * can be rebuilt from them. One player in a hundred may differ, for a correction in flight.
 */
export function nightsAreComplete(nights: ScorableNight[], players: { id: string; gp: number }[]): boolean {
  const games = new Map<string, number>();
  for (const n of nights) for (const p of n.players) games.set(p.id, (games.get(p.id) ?? 0) + 1);
  return players.filter((p) => games.get(p.id) === p.gp).length >= 0.99 * players.length;
}
