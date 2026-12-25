// Every statistic quoted on /method, computed from the same data as the boards.
import { COMPONENTS, N_COMPONENTS, STAR_USAGE, USAGE_INDEX } from "../../lib/formula.ts";
import type { AwardRow, Evidence, Night, RankCheck, SeasonBoard } from "../../lib/types.ts";
import type { ScorableNight } from "./pbp.ts";
import { WEIGHTS, addUp, corr, gameLogs, mean, nightsAreComplete, ranks, round, scorePool, seeded, shuffled } from "./stats.ts";

const SEED = 2026;
const SHAKES = 1000;
const SHAKE = 0.2;
const TOP = 20;
const SPLITS = 20;
const at = (key: string) => COMPONENTS.findIndex((c) => c.key === key);

/**
 * Second chance points and charges are not in data/raw. These are pbpstats season totals
 * for the players with 1,000 minutes, added up by hand from the API on the date given.
 */
const MEASURED: Evidence["measured"] = {
  on: "2026-12-24",
  season: "2025-26",
  players: 279,
  secondChance: 0.72,
  chargesDrawn: 580,
  charges: 640,
  offensiveDrawn: 2292,
  offensive: 2201,
};

export type Award = Pick<AwardRow, "season" | "id" | "name" | "source">;

const flat = (board: SeasonBoard) => Float64Array.from(board.players.flatMap((p) => p.v));

/** Season scores rebuilt from odd games only and even games only. */
function oddEven(board: SeasonBoard, nights: ScorableNight[]) {
  const logs = gameLogs(nights, board.players.map((p) => p.id));
  const half = (start: number) => {
    const totals = new Float64Array(logs.length * N_COMPONENTS);
    logs.forEach((log, p) => {
      const picks: number[] = [];
      for (let g = start; g < log.games; g += 2) picks.push(g);
      addUp(log, picks, totals, p);
    });
    return Array.from(scorePool(totals, logs.length));
  };
  const odd = half(0);
  const even = half(1);
  const placeInOdd = ranks(Float64Array.from(odd));
  const moves = Array.from(ranks(Float64Array.from(even)), (r, p) => Math.abs(r - placeInOdd[p])).sort((a, b) => a - b);
  return {
    season: board.season,
    players: logs.length,
    r: round(corr(odd, even), 2),
    moved: moves[Math.floor(moves.length / 2)],
  };
}

/** Correlation of season scores for everyone who qualified in back-to-back finished seasons. */
function yearToYear(done: SeasonBoard[]) {
  const now: number[] = [];
  const next: number[] = [];
  const players = new Set<string>();
  const asc = [...done].reverse();
  for (let s = 1; s < asc.length; s++) {
    const before = new Map(asc[s - 1].players.map((p) => [p.id, p.glue]));
    for (const p of asc[s].players) {
      const was = before.get(p.id);
      if (was === undefined) continue;
      now.push(was);
      next.push(p.glue);
      players.add(p.id);
    }
  }
  return { pairs: now.length, players: players.size, from: asc[0].season, to: asc.at(-1)!.season, r: round(corr(now, next), 2) };
}

/** How well a player's average over n nights agrees with his average over n other nights. */
function nightsAgree(season: string, nights: Night[]) {
  const sizes = [1, 10, 20];
  const games = new Map<string, number[]>();
  for (const n of nights) for (const p of n.players) games.set(p.id, [...(games.get(p.id) ?? []), p.glue]);
  // the same players at every size, so only the number of nights differs
  const pool = [...games.values()].filter((g) => g.length >= 2 * sizes.at(-1)!);
  const random = seeded(SEED);
  const sums = sizes.map(() => 0);
  for (let s = 0; s < SPLITS; s++) {
    const mixed = pool.map((g) => shuffled(g, random));
    sizes.forEach((n, k) => {
      sums[k] += corr(mixed.map((g) => mean(g.slice(0, n))), mixed.map((g) => mean(g.slice(n, 2 * n))));
    });
  }
  return { season, players: pool.length, r: sizes.map((n, k) => ({ nights: n, r: round(sums[k] / SPLITS, 2) })) };
}

/** How often the side with more GLUE, summed over its qualified players, won the game. */
function winning(nights: Night[]) {
  let games = 0;
  let won = 0;
  for (const night of nights) {
    const sum = new Map<string, number>();
    for (const p of night.players) sum.set(p.team, (sum.get(p.team) ?? 0) + p.glue);
    for (const g of night.games) {
      const home = sum.get(g.home);
      const away = sum.get(g.away);
      if (home === undefined || away === undefined || home === away || g.homePts === g.awayPts) continue;
      games++;
      if (home > away === g.homePts > g.awayPts) won++;
    }
  }
  return { games, share: round(won / games, 3), from: nights[0].date, to: nights.at(-1)!.date };
}

/** Average overlap of the top 20 when every weight is moved at random by up to 20%. */
function shakenWeights(board: SeasonBoard) {
  const rows = flat(board);
  const n = board.players.length;
  const random = seeded(SEED);
  let kept = 0;
  for (let t = 0; t < SHAKES; t++) {
    const weights = WEIGHTS.map((w) => w * (1 - SHAKE + 2 * SHAKE * random()));
    const rank = ranks(scorePool(rows, n, weights));
    // board.players is in rank order, so the published top 20 are the first 20 rows
    for (let p = 0; p < TOP; p++) if (rank[p] <= TOP) kept++;
  }
  return { season: board.season, runs: SHAKES, top: TOP, kept: round(kept / SHAKES, 1) };
}

function awardCheck(boards: SeasonBoard[], awards: Award[]): AwardRow[] {
  return awards
    .map((a) => {
      const board = boards.find((b) => b.season === a.season && !b.inProgress);
      const line = board?.players.find((p) => p.id === a.id);
      // null of: that season is not scored. null rank: he was under the minutes bar.
      return { ...a, of: board?.players.length ?? null, rank: line?.rank ?? null, glue: line?.glue ?? null };
    })
    .sort((a, b) => b.season.localeCompare(a.season));
}

export function buildEvidence(input: {
  boards: SeasonBoard[];
  nights: Night[];
  rawNights: ScorableNight[];
  awards: Award[];
  ranges: RankCheck;
}): Evidence {
  const { boards, nights, rawNights, awards, ranges } = input;
  const done = boards.filter((b) => !b.inProgress);
  const latest = done[0];
  // the latest finished season whose every night is stored
  const nightly = done.find((b) => nightsAreComplete(rawNights.filter((n) => n.season === b.season), b.players));
  if (!latest || !nightly) throw new Error("evidence: no finished season with complete nightly data");

  const col = (board: SeasonBoard, key: string) => board.players.map((p) => p.v[at(key)]);
  const sum = (key: string) => col(latest, key).reduce((a, b) => a + b, 0);
  const minutes = done.map((b) => corr(b.players.map((p) => p.glue), b.players.map((p) => p.min)));
  const stars = done.map((b) => b.players.filter((p) => p.v[USAGE_INDEX] >= STAR_USAGE));
  const starsAbove = stars.map((s) => s.filter((p) => p.glue > 0).length);

  const evidence: Evidence = {
    asOf: nights.at(-1)!.date,
    oddEven: oddEven(nightly, rawNights.filter((n) => n.season === nightly.season)),
    yearToYear: yearToYear(done),
    nightsAgree: nightsAgree(nightly.season, nights.filter((n) => n.season === nightly.season)),
    winning: winning(nights),
    shaken: shakenWeights(latest),
    looseBall: { season: latest.season, players: latest.players.length, r: round(corr(col(latest, "lbfd"), col(latest, "oreb")), 2) },
    freeThrows: { season: latest.season, players: latest.players.length, average: round((100 * sum("ftm")) / (sum("ftm") + sum("mft")), 1) },
    minutes: { seasons: done.length, low: round(Math.min(...minutes), 2), high: round(Math.max(...minutes), 2) },
    stars: {
      seasons: done.length,
      count: stars.reduce((a, s) => a + s.length, 0),
      above: starsAbove.reduce((a, b) => a + b, 0),
      fewest: Math.min(...starsAbove),
      most: Math.max(...starsAbove),
    },
    measured: MEASURED,
    award: awardCheck(boards, awards),
    ranges,
  };
  warnIfProseIsWrong(evidence);
  return evidence;
}

/** The sentences on /method assume these. A warning means the words need another look. */
function warnIfProseIsWrong(e: Evidence) {
  const [one, ten, twenty] = e.nightsAgree.r.map((x) => x.r);
  const checks: [string, boolean][] = [
    ["odd and even games agree closely", e.oddEven.r >= 0.8],
    ["season to season is a clear but looser link", e.yearToYear.r >= 0.4 && e.yearToYear.r < e.oddEven.r],
    ["one night says little, twenty say a lot more", one < 0.35 && ten > one && twenty > ten],
    ["the side with more GLUE usually wins", e.winning.share > 0.55 && e.winning.share < 0.8],
    ["the top 20 mostly survives new weights", e.shaken.kept >= 16],
    ["loose ball fouls drawn track offensive rebounds", e.looseBall.r >= 0.6],
    ["season scores barely track minutes", Math.max(Math.abs(e.minutes.low), Math.abs(e.minutes.high)) <= 0.25],
    ["most stars score below zero", e.stars.above / e.stars.count < 0.4],
  ];
  for (const [claim, holds] of checks) if (!holds) console.warn(`WARNING /method says "${claim}", and the data no longer does`);
}
