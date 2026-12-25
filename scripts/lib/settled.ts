// How settled a season's order is: each player's games are drawn again at random, with
// repeats, the league is rescored, and the middle 80% of the ranks he lands on is kept.
// The build publishes the ranges only while data/rank-check.json, written by
// scripts/check-ranges.ts, says the method passed its backtest.
// It measures game-to-game luck only. It is not a forecast, and it never changes a score.
import { N_COMPONENTS } from "../../lib/formula.ts";
import type { RankCheck, SeasonBoard } from "../../lib/types.ts";
import type { ScorableNight } from "./pbp.ts";
import { eastern } from "./clock.ts";
import { addUp, gameLogs, nightsAreComplete, ranks, round, scorePool, seeded, shuffled } from "./stats.ts";
import type { GameLog } from "./stats.ts";

const DRAWS = 400;
const SEED = 2026;
/** The ranges are published only if the backtest covers this share of ranks. */
const BAR: [number, number] = [0.75, 0.85];
/** Coverage moves by about two points from one split to the next, so a few splits cannot settle it. */
const BACKTEST = { splits: 200, draws: 200 };

/** Scores from repeated draws of each player's own games, one array per draw. */
function redraw(logs: GameLog[], draws: number, random: () => number): Float64Array[] {
  const totals = new Float64Array(logs.length * N_COMPONENTS);
  const out: Float64Array[] = [];
  for (let d = 0; d < draws; d++) {
    logs.forEach((log, p) => {
      const picks = new Int32Array(log.games);
      for (let k = 0; k < log.games; k++) picks[k] = Math.floor(random() * log.games);
      addUp(log, picks, totals, p);
    });
    out.push(scorePool(totals, logs.length));
  }
  return out;
}

/** The 10th and 90th percentile rank of each player over a set of draws. */
function middle80(draws: Float64Array[]): [number, number][] {
  const perDraw = draws.map(ranks);
  return Array.from(draws[0], (_, p) => {
    const mine = Int32Array.from(perDraw, (r) => r[p]).sort();
    return [mine[Math.floor(0.1 * (mine.length - 1))], mine[Math.ceil(0.9 * (mine.length - 1))]];
  });
}

const pick = (log: GameLog, games: number[]): GameLog => {
  const width = log.rows.length / log.games;
  const rows = new Float64Array(games.length * width);
  games.forEach((g, k) => rows.set(log.rows.subarray(g * width, (g + 1) * width), k * width));
  return { games: games.length, rows };
};

const actual = (logs: GameLog[]) => {
  const totals = new Float64Array(logs.length * N_COMPONENTS);
  logs.forEach((log, p) => addUp(log, Array.from({ length: log.games }, (_, g) => g), totals, p));
  return scorePool(totals, logs.length);
};

/**
 * Build ranges from one half of a season, then see how often the other half's rank falls
 * inside. The other half has luck of its own, so its spread is added before comparing.
 */
function covered(first: GameLog[], second: GameLog[], random: () => number) {
  const score = actual(second);
  const rank = ranks(score);
  const a = redraw(first, BACKTEST.draws, random);
  const b = redraw(second, BACKTEST.draws, random);
  const both = a.map((s, d) => s.map((x, p) => x + b[d][p] - score[p]));
  const share = (ranges: [number, number][]) =>
    ranges.filter(([low, high], p) => rank[p] >= low && rank[p] <= high).length / ranges.length;
  return { widened: share(middle80(both)), raw: share(middle80(a)) };
}

function backtest(season: string, logs: GameLog[]): RankCheck {
  const random = seeded(SEED);
  let widened = 0;
  let raw = 0;
  for (let s = 0; s < BACKTEST.splits; s++) {
    const halves = logs.map((log) => {
      const order = shuffled(Array.from({ length: log.games }, (_, g) => g), random);
      const mid = Math.floor(log.games / 2);
      return [pick(log, order.slice(0, mid)), pick(log, order.slice(mid))];
    });
    const r = covered(halves.map((h) => h[0]), halves.map((h) => h[1]), random);
    widened += r.widened / BACKTEST.splits;
    raw += r.raw / BACKTEST.splits;
  }
  // The same test in calendar order, where roles and teams change as well as luck.
  const order = logs.map((log) => Array.from({ length: log.games }, (_, g) => g));
  const inOrder = covered(
    logs.map((log, p) => pick(log, order[p].slice(0, Math.floor(log.games / 2)))),
    logs.map((log, p) => pick(log, order[p].slice(Math.floor(log.games / 2)))),
    random,
  );
  return {
    measured: eastern(new Date()).date,
    season,
    players: logs.length,
    draws: BACKTEST.draws,
    splits: BACKTEST.splits,
    coverage: round(widened, 3),
    rawCoverage: round(raw, 3),
    calendarCoverage: round(inOrder.widened, 3),
    bar: BAR,
    // Both ways of splitting the season have to reach the bar: 75.3% on random halves alone is luck.
    shown: widened >= BAR[0] && widened <= BAR[1] && inOrder.widened >= BAR[0],
  };
}

/** Runs the backtest on the latest finished season with complete nightly data. */
export function checkRanges(boards: SeasonBoard[], nights: ScorableNight[]): RankCheck {
  const finished = withNights(boards, nights).find((u) => !u.board.inProgress);
  if (!finished) throw new Error("no finished season with complete nightly data");
  return backtest(finished.board.season, finished.logs);
}

function withNights(boards: SeasonBoard[], nights: ScorableNight[]) {
  return boards.flatMap((board) => {
    const own = nights.filter((n) => n.season === board.season);
    if (own.length === 0 || !nightsAreComplete(own, board.players)) return [];
    const logs = gameLogs(own, board.players.map((p) => p.id));
    return logs.every((l) => l.games > 0) ? [{ board, logs }] : [];
  });
}

/** Writes rankLow and rankHigh onto season lines, only if the stored backtest passed. */
export function addRankRanges(boards: SeasonBoard[], nights: ScorableNight[], check: RankCheck) {
  if (!check.shown) return;
  for (const { board, logs } of withNights(boards, nights)) {
    const ranges = middle80(redraw(logs, DRAWS, seeded(SEED)));
    board.players.forEach((line, p) => {
      // the printed rank always belongs to its own range
      line.rankLow = Math.min(line.rank, ranges[p][0]);
      line.rankHigh = Math.max(line.rank, ranges[p][1]);
    });
  }
}
