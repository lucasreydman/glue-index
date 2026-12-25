// Brings data/raw in line with the schedule: whatever is missing, partial or different is pulled, and
// a second run changes nothing. Sources are passed in so scripts/test-sync.ts can stub them.
import path from "node:path";
import { USAGE_INDEX } from "../../lib/formula.ts";
import { addDays, daysBetween, eastern } from "./clock.ts";
import { checkFields, withComponents } from "./fields.ts";
import { assembleNight, checkNight, completeGames, notIn, pair, sameNight } from "./night.ts";
import { FIELDS, RAW, existsSync, listJson, nightPath, readJson, seasonForDate, seasonPath, writeJson } from "./pbp.ts";
import type { Matchup, RawGame, RawNight, RawPlayer, RawSeason } from "./pbp.ts";
import type { Slate } from "./slate.ts";

export type Sources = {
  schedule: (season: string) => Promise<Map<string, RawGame[]>>;
  totals: (season: string, date?: string) => Promise<RawPlayer[]>;
  slate: (date: string) => Promise<Slate | null>;
  now: () => Date;
  sleep: (ms: number) => Promise<unknown>;
};

export type SyncResult = {
  /** Dates written. */
  written: string[];
  /** Things that went wrong. Anything sound was still written. */
  problems: string[];
  /** Whether last night has all its games, as far as the sources can tell. */
  lastNightDone: boolean;
};

const PAUSE_MS = 1500;
/** How far back ESPN is asked. Older gaps are found by comparing with the pbpstats schedule. */
const RECENT_DAYS = 3;
/** With no word from ESPN, a season that has been quiet for this long is taken to be on a break. */
const QUIET_DAYS = 10;
const WEEK_DAYS = 7;

export async function loadNights(season: string): Promise<Map<string, RawNight>> {
  const nights = new Map<string, RawNight>();
  for (const file of await listJson(path.join(RAW, "nights", season))) {
    const night = await readJson<RawNight>(path.join(RAW, "nights", season, file));
    nights.set(night.date, night);
  }
  return nights;
}

const soundGames = (night?: RawNight) => (night ? completeGames(night.games, night.players) : []);

const samePairs = (a: Matchup[], b: Matchup[]) => a.map(pair).sort().join() === b.map(pair).sort().join();

type Options = {
  /** Compare every date with the pbpstats schedule even if the recent nights look complete. */
  full?: boolean;
  /** Pull every date again. */
  force?: boolean;
};

export async function syncNights(season: string, src: Sources, { full, force }: Options = {}): Promise<SyncResult> {
  const today = eastern(src.now()).date;
  const last = addDays(today, -1);
  const stored = await loadNights(season);
  const problems: string[] = [];
  const written: string[] = [];

  // What should be on file for the most recent dates. A game still being played counts for last night only.
  const slates = new Map<string, Matchup[] | null>();
  let finals = 0;
  // A night in the old format lacks charges and cannot be scored.
  let gap = [...stored.values()].some((n) => !n.fields);
  for (let back = RECENT_DAYS; back >= 1; back--) {
    const date = addDays(today, -back);
    if (seasonForDate(date) !== season) continue;
    const slate = await src.slate(date);
    const expected = slate && [...slate.final, ...(date === last ? slate.pending : [])];
    slates.set(date, expected);
    if (!slate || !expected) {
      gap = true;
      continue;
    }
    const night = stored.get(date);
    const sound = soundGames(night);
    const finalsMissing = notIn(slate.final, sound).length;
    finals += finalsMissing;
    // Also catches a game that was announced as missing and has since been postponed.
    if (finalsMissing > 0 || (night && !samePairs(night.missing ?? [], notIn(expected, sound)))) gap = true;
  }

  const lastNightDone = () => {
    const slate = slates.get(last);
    const night = stored.get(last);
    if (slate) return notIn(slate, soundGames(night)).length === 0;
    if (slate === undefined) return true; // Last night belongs to another season
    if (night) return !night.missing && soundGames(night).length === night.games.length;
    const newest = [...stored.keys()].at(-1);
    return newest === undefined || daysBetween(newest, today) > QUIET_DAYS;
  };

  if (!gap && !full && !force) return { written, problems, lastNightDone: lastNightDone() };

  const schedule = await src.schedule(season);
  if (schedule.size === 0) {
    if (stored.size > 0 || finals > 0) throw new Error(`pbpstats lists no games for ${season}`);
    return { written, problems, lastNightDone: lastNightDone() };
  }

  let calls = 0;
  /** False when the API itself is failing, so there is no point in asking for the next date. */
  const pull = async (date: string): Promise<boolean> => {
    if (calls++ > 0) await src.sleep(PAUSE_MS);
    const before = stored.get(date);
    let rows: RawPlayer[];
    try {
      rows = await src.totals(season, date);
    } catch (err) {
      problems.push(`${date}: ${err}`);
      return false;
    }
    try {
      const slate = slates.get(date) ?? before?.missing ?? [];
      const night = assembleNight(season, date, schedule.get(date)!, slate, rows);
      if (night.games.length === 0) {
        console.warn(`${date}: no complete game yet`);
        if (before) throw new Error(`${date}: the pull has no complete game`);
        return true;
      }
      checkNight(night, before);
      if (sameNight(night, before)) return true;
      await writeJson(nightPath(season, date), night);
      stored.set(date, night);
      written.push(date);
      const total = night.games.length + (night.missing?.length ?? 0);
      console.log(`${date}: ${night.games.length} of ${total} games, ${night.players.length} players`);
    } catch (err) {
      problems.push(String(err));
    }
    return true;
  };

  /** Whether the stored file already says everything the schedule and the slate do. */
  const upToDate = (date: string) => {
    const night = stored.get(date);
    if (!night?.fields) return false;
    const sound = new Map(soundGames(night).map((g) => [g.id, g]));
    if (sound.size !== night.games.length) return false;
    const listed = schedule.get(date)!;
    if (!listed.every((g) => sound.get(g.id)?.homePts === g.homePts && sound.get(g.id)?.awayPts === g.awayPts)) {
      return false;
    }
    const slate = slates.get(date);
    return !slate || samePairs(night.missing ?? [], notIn(slate, night.games));
  };

  const dates = [...schedule.keys()].filter((d) => d < today).sort();
  const newestBefore = [...stored.keys()].sort().at(-1) ?? "";
  let alive = true;
  for (const date of dates) {
    if (!alive) break;
    if (force || !upToDate(date)) alive = await pull(date);
  }

  // Once a new night is complete, pull the two before it again to pick up stat corrections.
  const newest = dates.at(-1);
  if (alive && !force && newest && written.includes(newest) && newest >= newestBefore && !stored.get(newest)?.missing) {
    for (const date of dates.slice(-3, -1)) {
      if (alive && !written.includes(date)) alive = await pull(date);
    }
  }
  return { written, problems, lastNightDone: lastNightDone() };
}

/** Whether a file has not been refreshed for a week, or does not exist. */
export const isStale = (fetchedAt: string | undefined, now: Date) =>
  !fetchedAt || now.getTime() - Date.parse(fetchedAt) >= WEEK_DAYS * 86_400_000;

/** Season totals are due when they do not cover the stored nights, and otherwise once a week. */
export async function totalsDue(season: string, now: Date): Promise<"nights" | "week" | null> {
  const nights = await loadNights(season);
  if (nights.size === 0) return null;
  if (!existsSync(seasonPath(season))) return "nights";
  const file = await readJson<RawSeason>(seasonPath(season));
  if (file.games !== countGames(nights)) return "nights";
  return isStale(file.fetchedAt, now) ? "week" : null;
}

const countGames = (nights: Map<string, RawNight>) => [...nights.values()].reduce((n, x) => n + x.games.length, 0);

/** The first season whose play-by-play has every mapped field. */
const FIRST_TRACKED = "2005-06";

/** Pulls a season's totals and stores them, unless they are behind what is already on file. */
export async function syncTotals(season: string, src: Sources): Promise<void> {
  const players = await src.totals(season);
  if (players.length === 0) throw new Error(`${season}: no season totals`);
  const nights = await loadNights(season);
  // In the first days nobody may have drawn a charge yet, so the totals get the same allowance as a night.
  if (season >= FIRST_TRACKED) checkFields(players, countGames(nights) || Infinity, `${season} totals`);

  const file = seasonPath(season);
  if (nights.size > 0) {
    compareWithNights(season, players, nights);
  } else if (existsSync(file)) {
    const before = (await readJson<RawSeason>(file)).players.length;
    if (players.length < before) throw new Error(`${season}: ${players.length} players, ${before} on file`);
  }
  const coverage = nights.size > 0 && { through: [...nights.keys()].at(-1)!, games: countGames(nights) };
  await writeJson(file, { season, fetchedAt: src.now().toISOString(), ...coverage, fields: [...FIELDS], players });
  console.log(`${season}: ${players.length} players`);
}

/** pbpstats answers with this many players at most. About 580 play in a season. */
const API_ROWS = 500;

/** Totals below the summed nights are old and refused. Other differences are corrections, so only reported. */
function compareWithNights(season: string, players: RawPlayer[], nights: Map<string, RawNight>) {
  const sums = new Map<string, { name: string; gp: number; pts: number; v: number[] }>();
  for (const night of nights.values()) {
    for (const p of withComponents(night)) {
      const sum = sums.get(p.id);
      if (!sum) sums.set(p.id, { name: p.name, gp: p.gp, pts: p.pts, v: [...p.v] });
      else {
        sum.gp += p.gp;
        sum.pts += p.pts;
        p.v.forEach((x, i) => (sum.v[i] += x));
      }
    }
  }
  const totals = new Map(withComponents({ fields: [...FIELDS], players }).map((p) => [p.id, p]));
  // A full answer leaves out the players with the fewest minutes, so being absent from one means nothing.
  const full = players.length >= API_ROWS;
  const behind = [...sums]
    .filter(([id, s]) => (totals.has(id) ? totals.get(id)!.gp < s.gp : !full))
    .map(([, s]) => s.name);
  if (behind.length > 0) {
    const names = behind.slice(0, 5).join(", ");
    throw new Error(`${season}: totals are behind the stored nights for ${behind.length} players (${names})`);
  }
  // Usage is a rate, so it does not add up across games.
  const differ = [...sums].filter(([id, s]) => {
    const t = totals.get(id);
    return t && t.gp === s.gp && (t.pts !== s.pts || t.v.some((x, i) => i !== USAGE_INDEX && x !== s.v[i]));
  });
  if (differ.length > 0) {
    console.warn(`${season}: totals and nights disagree for ${differ.map(([, s]) => s.name).join(", ")}`);
  }
}
