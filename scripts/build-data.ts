// Scores everything in data/raw and writes the JSON the site is built from.
//
//   data/site/**          read by the Next.js build (not committed)
//   public/data/**        the same nightly and season boards, served as a public JSON API
import { rm } from "node:fs/promises";
import path from "node:path";
import {
  BASELINE_MIN_GAMES,
  COMPONENTS,
  GAME_MIN_SECONDS,
  N_COMPONENTS,
  SEASON_GAMES,
  SEASON_MIN_MINUTES,
} from "../lib/formula.ts";
import type {
  CareerRow,
  Line,
  Night,
  PlayerFile,
  PlayerGame,
  PlayerSeason,
  RankCheck,
  SeasonBoard,
  SiteIndex,
} from "../lib/types.ts";
import { RAW, ROOT, listDirs, listJson, readJson, writeJson } from "./lib/pbp.ts";
import type { RawNight, RawPlayer, RawSeason, ScorableNight } from "./lib/pbp.ts";
import { withComponents } from "./lib/fields.ts";
import { contractKey, salaryPath } from "./lib/salaries.ts";
import { addNightVerdicts, addPlayerVerdicts, scoreScale } from "./lib/verdicts.ts";
import { buildForm } from "./lib/form.ts";
import { addSimilar } from "./lib/similar.ts";
import { buildEvidence } from "./lib/evidence.ts";
import { loadSchedule } from "./lib/schedule.ts";
import { writeTeams } from "./lib/teams.ts";
import type { Award } from "./lib/evidence.ts";
import { finderPlayers } from "./lib/finder.ts";
import { addRankRanges } from "./lib/settled.ts";
import type { RawSalaries } from "./lib/salaries.ts";
import { existsSync } from "node:fs";

const SITE = path.join(ROOT, "data", "site");
const PUBLIC = path.join(ROOT, "public", "data");
const WEIGHTS = COMPONENTS.map((c) => c.weight);
const OFD = COMPONENTS.findIndex((c) => c.key === "ofd");
const LBFD = COMPONENTS.findIndex((c) => c.key === "lbfd");

/**
 * Replaying 2025-26 day by day, season scores correlate with the final ones at r = 0.37 after one game,
 * 0.79 after 10 and 0.87 after 20. Before that the board is flagged as a small sample.
 */
const SETTLED_GAMES = 20;

const round = (x: number, places: number) => Math.round(x * 10 ** places) / 10 ** places;

/** A raw player with the component values worked out. */
type Scored = RawPlayer & { v: number[] };
type Dist = { mean: number[]; sd: number[] };

/** Mean and sample standard deviation per component, from running sums. */
function distFromSums(n: number, sum: number[], sumSq: number[]): Dist {
  const mean = sum.map((s) => s / n);
  const sd = sumSq.map((sq, i) => (n > 1 ? Math.sqrt(Math.max(0, (sq - n * mean[i] ** 2) / (n - 1))) : 0));
  return { mean, sd };
}

function dist(pool: number[][]): Dist {
  const sum = new Array(N_COMPONENTS).fill(0);
  const sumSq = new Array(N_COMPONENTS).fill(0);
  for (const v of pool) {
    for (let i = 0; i < N_COMPONENTS; i++) {
      sum[i] += v[i];
      sumSq[i] += v[i] ** 2;
    }
  }
  return distFromSums(pool.length, sum, sumSq);
}

function score(v: number[], d: Dist): { glue: number; c: number[] } {
  const c = v.map((x, i) => (d.sd[i] > 0 ? (WEIGHTS[i] * (x - d.mean[i])) / d.sd[i] : 0));
  return { glue: round(c.reduce((a, b) => a + b, 0), 2), c: c.map((x) => round(x, 3)) };
}

function toLines(players: Scored[], d: Dist): Line[] {
  const lines = players.map((p) => ({
    rank: 0,
    id: p.id,
    name: p.name.replace(/\s+/g, " "),
    team: p.team,
    min: round(p.sec / 60, 1),
    gp: p.gp,
    ...score(p.v, d),
    v: p.v,
    pts: p.pts,
    reb: p.reb,
    ast: p.ast,
  }));
  lines.sort((a, b) => b.glue - a.glue);
  lines.forEach((l, i) => (l.rank = i + 1));
  return lines;
}

// ---------------------------------------------------------------- seasons

const nightSeasonsAsc = await listDirs(path.join(RAW, "nights"));
const nightDates = new Map<string, string[]>();
for (const season of nightSeasonsAsc) {
  const dates = (await listJson(path.join(RAW, "nights", season))).map((f) => f.replace(".json", ""));
  nightDates.set(season, dates);
}

/** Players' teams on the last night each of them appeared. Season totals keep a traded player's old team for a while. */
async function latestTeams(season: string): Promise<Map<string, string>> {
  const teams = new Map<string, string>();
  for (const date of nightDates.get(season) ?? []) {
    const night = await readJson<RawNight>(path.join(RAW, "nights", season, `${date}.json`));
    for (const p of night.players) teams.set(p.id, p.team);
  }
  return teams;
}

/** Games each team has played, from the stored nights. */
async function gamesPlayed(season: string): Promise<number[]> {
  const played = new Map<string, number>();
  for (const date of nightDates.get(season) ?? []) {
    const { games } = await readJson<RawNight>(path.join(RAW, "nights", season, `${date}.json`));
    for (const team of games.flatMap((g) => [g.home, g.away])) played.set(team, (played.get(team) ?? 0) + 1);
  }
  return [...played.values()];
}

/** Whether a season is still going: until every team has played 82, or by May, when one that lost a game to weather is over too. */
function stillGoing(raw: RawSeason, played: number[]): boolean {
  const over = `${Number(raw.season.slice(0, 4)) + 1}-05-01`;
  return raw.fetchedAt < over && Math.min(...played, SEASON_GAMES) < SEASON_GAMES;
}

const seasonFiles = await listJson(path.join(RAW, "seasons"));
const boards: SeasonBoard[] = [];
/** Minutes in the season in progress, for everyone who has played in it. */
const minutes = new Map<string, number>();
for (const file of seasonFiles) {
  const raw = await readJson<RawSeason>(path.join(RAW, "seasons", file));
  const isLatest = file === seasonFiles.at(-1);
  const played = isLatest ? await gamesPlayed(raw.season) : [];
  const inProgress = isLatest && stillGoing(raw, played);
  // A traded player can have played more games than any team, so a season in progress goes by its teams.
  const teamGames = Math.min(SEASON_GAMES, Math.max(...(inProgress && played.length > 0 ? played : raw.players.map((p) => p.gp))));
  if (inProgress) for (const p of raw.players) minutes.set(p.id, p.sec / 60);
  const minMinutes = Math.round((SEASON_MIN_MINUTES * teamGames) / SEASON_GAMES);
  const qualified = withComponents(raw).filter((p) => p.sec / 60 >= minMinutes);

  // Foul-drawn tracking only exists in later play-by-play. Skip past seasons without it.
  // In the first week of a new season few players have drawn one yet, which is no reason to hide the board.
  const share = (i: number) => qualified.filter((p) => p.v[i] > 0).length / Math.max(1, qualified.length);
  if (!inProgress && (share(OFD) < 0.5 || share(LBFD) < 0.3)) {
    console.log(`${raw.season}: skipped, fouls drawn not tracked (${round(share(OFD), 2)}, ${round(share(LBFD), 2)})`);
    continue;
  }

  const d = dist(qualified.map((p) => p.v));
  const dates = nightDates.get(raw.season) ?? [];
  // Totals can be older than the last night, when their refresh failed.
  const asOf = raw.through ?? dates.at(-1) ?? null;
  const lines = toLines(qualified, d);
  if (inProgress) {
    const teams = await latestTeams(raw.season);
    for (const line of lines) line.team = teams.get(line.id) ?? line.team;
  }
  let salariesAsOf: string | null = null;
  if (existsSync(salaryPath(raw.season))) {
    const salaries = await readJson<RawSalaries>(salaryPath(raw.season));
    const byName = new Map(salaries.players.map((p) => [contractKey(p.name), p]));
    salariesAsOf = salaries.fetchedAt.slice(0, 10);
    const unmatched: string[] = [];
    for (const line of lines) {
      const contract = byName.get(contractKey(line.name));
      if (contract) Object.assign(line, { salary: contract.salary, aav: contract.aav });
      else unmatched.push(line.name);
    }
    console.log(`${raw.season}: ${lines.length - unmatched.length} of ${lines.length} qualified players matched to a contract`);
    if (unmatched.length) console.log(`  no contract for ${unmatched.join(", ")}`);
  }
  boards.push({
    season: raw.season,
    inProgress,
    settled: !inProgress || teamGames >= SETTLED_GAMES,
    asOf,
    teamGames,
    minMinutes,
    mean: d.mean.map((x) => round(x, 9)),
    sd: d.sd.map((x) => round(x, 9)),
    salariesAsOf,
    players: lines,
  });
}
boards.sort((a, b) => b.season.localeCompare(a.season));
console.log(`seasons scored: ${boards.length} (${boards.at(-1)?.season} to ${boards[0]?.season})`);

// ---------------------------------------------------------------- nights

type PoolGame = { date: string; season: string; v: number[] };
const rawNights: ScorableNight[] = [];
for (const season of nightSeasonsAsc) {
  for (const date of nightDates.get(season)!) {
    const night = await readJson<RawNight>(path.join(RAW, "nights", season, `${date}.json`));
    rawNights.push({ ...night, players: withComponents(night) });
  }
}
rawNights.sort((a, b) => a.date.localeCompare(b.date));

// Every qualified player-game in date order, with prefix sums so any contiguous
// window's mean and deviation is O(components).
const pool: PoolGame[] = [];
const nightRange = new Map<string, { start: number; end: number }>();
for (const night of rawNights) {
  const start = pool.length;
  for (const p of night.players) {
    if (p.sec >= GAME_MIN_SECONDS) pool.push({ date: night.date, season: night.season, v: p.v });
  }
  nightRange.set(night.date, { start, end: pool.length });
}
const prefix: number[][] = [new Array(N_COMPONENTS * 2).fill(0)];
for (const g of pool) {
  const prev = prefix[prefix.length - 1];
  const next = prev.slice();
  for (let i = 0; i < N_COMPONENTS; i++) {
    next[i] += g.v[i];
    next[N_COMPONENTS + i] += g.v[i] ** 2;
  }
  prefix.push(next);
}
function windowDist(from: number, to: number): Dist {
  const a = prefix[from];
  const b = prefix[to];
  const diff = b.map((x, i) => x - a[i]);
  return distFromSums(to - from, diff.slice(0, N_COMPONENTS), diff.slice(N_COMPONENTS));
}

const seasonStart = new Map<string, number>();
pool.forEach((g, i) => {
  if (!seasonStart.has(g.season)) seasonStart.set(g.season, i);
});

const nights: Night[] = [];
for (const raw of rawNights) {
  const range = nightRange.get(raw.date)!;
  // Season to date, including this night. Early in a season that is too thin,
  // so top it up with the most recent games before it, then games after it.
  let from = seasonStart.get(raw.season) ?? range.start;
  let to = range.end;
  const short = () => BASELINE_MIN_GAMES - (to - from);
  if (short() > 0) from = Math.max(0, from - short());
  if (short() > 0) to = Math.min(pool.length, to + short());
  const d = windowDist(from, to);

  const sides = new Map<string, { opp: string; home: boolean }>();
  for (const g of raw.games) {
    sides.set(g.home, { opp: g.away, home: true });
    sides.set(g.away, { opp: g.home, home: false });
  }
  const players = toLines(
    raw.players.filter((p) => p.sec >= GAME_MIN_SECONDS),
    d,
  ).map((l) => ({ ...l, ...(sides.get(l.team) ?? { opp: "", home: true }) }));

  nights.push({
    date: raw.date,
    season: raw.season,
    games: raw.games,
    ...(raw.missing?.length && { missing: raw.missing }),
    baseline: {
      games: to - from,
      from: pool[from].date,
      to: pool[to - 1].date,
      mean: d.mean.map((x) => round(x, 9)),
      sd: d.sd.map((x) => round(x, 9)),
    },
    players,
  });
}
console.log(`nights scored: ${nights.length}, qualified player-games: ${pool.length}`);

// ---------------------------------------------------------------- evidence for /method, and rank ranges

const ranges = await readJson<RankCheck>(path.join(ROOT, "data", "rank-check.json"));
addRankRanges(boards, rawNights, ranges);
const awards = await readJson<Award[]>(path.join(ROOT, "data", "hustle-award.json"));
const evidence = buildEvidence({ boards, nights, rawNights, awards, ranges });

// ---------------------------------------------------------------- players and careers

const files = new Map<string, PlayerFile>();
const fileFor = (id: string, name: string) => {
  let f = files.get(id);
  if (!f) files.set(id, (f = { id, name, career: null, seasons: [], games: [] }));
  f.name = name;
  return f;
};

for (const board of [...boards].reverse()) {
  for (const line of board.players) {
    const season: PlayerSeason = { ...line, season: board.season, of: board.players.length, inProgress: board.inProgress };
    fileFor(line.id, line.name).seasons.push(season);
  }
}
for (const night of nights) {
  for (const l of night.players) {
    const game: PlayerGame = {
      date: night.date,
      season: night.season,
      team: l.team,
      opp: l.opp ?? "",
      home: l.home ?? true,
      min: l.min,
      glue: l.glue,
      rank: l.rank,
      of: night.players.length,
      v: l.v,
    };
    fileFor(l.id, l.name).games.push(game);
  }
}

// Career GLUE is the sum of completed, qualified season scores.
const careers: CareerRow[] = [];
for (const f of files.values()) {
  const done = f.seasons.filter((s) => !s.inProgress);
  if (done.length === 0) continue;
  const glue = round(done.reduce((a, s) => a + s.glue, 0), 2);
  const best = done.reduce((a, s) => (s.glue > a.glue ? s : a));
  const row: CareerRow = {
    rank: 0,
    id: f.id,
    name: f.name,
    glue,
    seasons: done.length,
    first: done[0].season,
    last: done.at(-1)!.season,
    avg: round(glue / done.length, 2),
    best: { season: best.season, glue: best.glue },
    teams: [...new Set(done.map((s) => s.team))],
  };
  careers.push(row);
  f.career = row;
}
careers.sort((a, b) => b.glue - a.glue);
careers.forEach((c, i) => (c.rank = i + 1));

addNightVerdicts(nights);
addPlayerVerdicts([...files.values()], boards, nights, minutes);
addSimilar(files.values(), boards);
const form = buildForm([...files.values()], nights, boards.find((b) => b.inProgress)?.season);

// ---------------------------------------------------------------- write

await rm(SITE, { recursive: true, force: true });
await rm(PUBLIC, { recursive: true, force: true });

const doneBoards = boards.filter((b) => !b.inProgress);
const index: SiteIndex = {
  generatedAt: new Date().toISOString(),
  updatedAt: (await readJson<RawSeason>(path.join(RAW, "seasons", seasonFiles.at(-1)!))).fetchedAt,
  scale: scoreScale(nights),
  latest: nights.at(-1)?.date ?? "",
  seasons: boards.map((b) => b.season),
  valueSeasons: boards.filter((b) => b.salariesAsOf).map((b) => b.season),
  nightSeasons: [...nightSeasonsAsc].reverse(),
  nights: nights.map((n) => n.date),
  playerIds: [...files.keys()],
  names: Object.fromEntries([...files.values()].map((f) => [f.id, f.name])),
  careerSeasons: { first: doneBoards.at(-1)?.season ?? "", last: doneBoards[0]?.season ?? "" },
};

await writeJson(path.join(SITE, "index.json"), index);
await writeJson(path.join(SITE, "careers.json"), careers);
await writeJson(path.join(SITE, "evidence.json"), evidence);
await writeJson(path.join(SITE, "form.json"), form);
await writeJson(path.join(PUBLIC, "form.json"), form);
for (const b of boards) {
  await writeJson(path.join(SITE, "seasons", `${b.season}.json`), b);
  await writeJson(path.join(PUBLIC, `season-${b.season}.json`), b);
}
for (const n of nights) {
  await writeJson(path.join(SITE, "nights", `${n.date}.json`), n);
  await writeJson(path.join(PUBLIC, `glue-${n.date}.json`), n);
}
if (nights.length) await writeJson(path.join(PUBLIC, "latest.json"), nights.at(-1));
await writeJson(path.join(PUBLIC, "search.json"), await finderPlayers(files.values()));
for (const f of files.values()) await writeJson(path.join(SITE, "players", `${f.id}.json`), f);

await writeTeams(SITE, boards[0], nights);

await writeJson(path.join(SITE, "schedule.json"), await loadSchedule());

// Every /night/DATE/x and /season/S/x that exists, for proxy.ts.
await writeJson(path.join(SITE, "scored.json"), Object.fromEntries([
  ...nights.map((n) => [n.date, n.players.map((l) => l.id)]),
  ...boards.map((b) => [b.season, ["stars", ...(b.salariesAsOf ? ["value"] : []), ...b.players.map((l) => l.id)]]),
]));

console.log(`players: ${files.size}, careers: ${careers.length}, latest night: ${index.latest}`);
