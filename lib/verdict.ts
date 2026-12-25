// The words for a night and for a player's season, written from the numbers alone.
// Pure functions: scripts/lib/verdicts.ts supplies the counts and scripts/check-verdicts.ts
// derives every figure again from the finished sentences.
import { STAR_USAGE, USAGE_INDEX, COMPONENTS } from "./formula.ts";
import { componentValue, count, mediumDate, monthLabel, ordinal, signed } from "./format.ts";
import type { Line, Night, NightVerdict, PlayerGame, PlayerSeason } from "./types.ts";

type Words = {
  /** With a count in front: "1 steal", "4 steals". */
  one: string;
  many: string;
  /** Without a count, for a season: "steals helped most". */
  bare: string;
};

const WORDS: Record<string, Words> = {
  stl: { one: "steal", many: "steals", bare: "steals" },
  rblk: { one: "recovered block", many: "recovered blocks", bare: "recovered blocks" },
  ofd: { one: "offensive foul drawn", many: "offensive fouls drawn", bare: "offensive fouls drawn" },
  oreb: { one: "offensive rebound", many: "offensive rebounds", bare: "offensive rebounds" },
  fg3m: { one: "three", many: "threes", bare: "threes" },
  ftm: { one: "free throw", many: "free throws", bare: "free throws" },
  lbfd: { one: "loose ball foul drawn", many: "loose ball fouls drawn", bare: "loose ball fouls drawn" },
  lto: { one: "live-ball turnover", many: "live-ball turnovers", bare: "live-ball turnovers" },
  usg: { one: "usage", many: "usage", bare: "usage" },
  badf: { one: "bad foul", many: "bad fouls", bare: "bad fouls" },
  ofc: { one: "offensive foul committed", many: "offensive fouls committed", bare: "offensive fouls committed" },
  mft: { one: "missed free throw", many: "missed free throws", bare: "missed free throws" },
  blkd: { one: "shot sent back", many: "shots sent back", bare: "shots sent back" },
  lbfc: { one: "loose ball foul committed", many: "loose ball fouls committed", bare: "loose ball fouls committed" },
};

const words = (i: number) => WORDS[COMPONENTS[i].key];
const order = (c: number[]) => c.map((_, i) => i).sort((a, b) => c[b] - c[a]);
const month = (date: string) => monthLabel(date.slice(0, 7));
const times = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------- nights

/** What came before a night. Every figure covers nights up to and including it, and nothing later. */
export type NightPast = {
  /** First night with player-by-player scores. */
  since: string;
  /** Scored player-games so far, and how many of them reached the winner's score. */
  playerGames: number;
  reached: number;
  /** How many nights have been scored, this one included. */
  nights: number;
  /** Winning scores of the earlier complete nights in `window`, lowest first. */
  winners: number[];
  window: "season" | "all";
  /** First places this season for the winner, this one included, and the most by anyone else. */
  wins: number;
  otherWins: number;
  /** The winner's scored games this season, this one included, and whether this is the best of them. */
  games: number;
  seasonHigh: boolean;
};

const CLOSE = 0.5;
const CLEAR = 2.5;
const COST = -1;
/** Below this many earlier nights a winning score has nothing to be measured against. */
export const MIN_WINDOW = 8;

function reasonFor(l: Line, i: number): string {
  if (i === USAGE_INDEX) return l.v[i] === 0 ? "0% usage" : `only ${componentValue(i, l.v[i])}% usage`;
  if (l.v[i] === 0) return `no ${words(i).many}`;
  return times(l.v[i], words(i).one, words(i).many);
}

/** The two largest contributions. A debit counts only when he avoided it altogether, or when it is low usage. */
export function topReasons(l: Line): number[] {
  return order(l.c)
    .filter((i) => l.c[i] > 0 && (COMPONENTS[i].side === "credit" || i === USAGE_INDEX || l.v[i] === 0))
    .slice(0, 2)
    // events first, then what was avoided
    .sort((a, b) => Number(COMPONENTS[a].side === "debit") - Number(COMPONENTS[b].side === "debit"));
}

function how(l: Line): string {
  const [a, b] = topReasons(l);
  let text = a === undefined ? "" : `with ${reasonFor(l, a)}`;
  if (b !== undefined) {
    const joint = b === USAGE_INDEX && COMPONENTS[a].side === "credit" ? "on" : "and";
    text += ` ${joint} ${reasonFor(l, b)}`;
  }
  const worst = order(l.c).at(-1)!;
  if (l.c[worst] <= COST && l.v[worst] > 0) {
    text += `, despite ${worst === USAGE_INDEX ? `${componentValue(worst, l.v[worst])}% usage` : reasonFor(l, worst)}`;
  }
  return text;
}

function opening(night: Night): string {
  const [first, second] = night.players;
  const gap = second ? Number((first.glue - second.glue).toFixed(2)) : Infinity;
  if (gap === 0) {
    return `${first.name} and ${second.name} tied for glue guy of the night at ${signed(first.glue)}. ${first.name} got there ${how(first)}`;
  }
  if (gap < CLOSE) return `${first.name} edged ${second.name} by ${gap.toFixed(2)} for glue guy of the night, ${how(first)}`;
  if (gap >= CLEAR && second) {
    return `${first.name} was the glue guy of the night by a clear ${gap.toFixed(2)}, ${how(first)}`;
  }
  return `${first.name} was the glue guy of the night ${how(first)}`;
}

export function median(sorted: number[]): number {
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function rarity(night: Night, past: NightPast): string {
  const score = signed(night.players[0].glue);
  const since = `since ${month(past.since)}`;
  if (past.nights <= MIN_WINDOW) {
    const place = past.reached === 1 ? "highest" : `${ordinal(past.reached)} highest`;
    if (past.nights === 1) return `${score} was the first score to beat, on opening night`;
    return `${score} was the ${place} score in the first ${past.nights} nights of the season`;
  }
  if (past.reached === 1) return `${score} was the highest of ${count(past.playerGames)} player-games ${since}`;
  if (past.reached / past.playerGames <= 0.005) {
    return `${score} is rare: only ${count(past.reached)} of ${count(past.playerGames)} player-games ${since} got that high`;
  }

  const when = past.window === "season" ? "this season" : since;
  const earlier = past.winners.length;
  const less = past.winners.filter((w) => w < night.players[0].glue).length;
  const slate = night.games.length <= 4 ? `, on a night of ${times(night.games.length, "game")},` : "";
  if (less === 0) return `${score}${slate} was the lowest winning score in ${earlier + 1} nights ${when}`;
  if (less / earlier <= 0.25) {
    return `${score}${slate} is low for a winner: only ${less} of ${earlier} earlier nights ${when} ${less === 1 ? "was" : "were"} won with less`;
  }
  if (less / earlier >= 0.7) return `${score} would have won ${less} of the ${earlier} earlier nights ${when}`;
  return `${score} is about normal for a winner: the median ${when} is ${signed(median(past.winners))}`;
}

/** One more fact, the first of these that is true. */
function history(l: Line, past: NightPast): string | null {
  if (past.wins >= 2) {
    const most = past.wins > past.otherWins ? ", more than anyone else" : past.wins === past.otherWins ? ", level with the most" : "";
    return `That makes ${past.wins} nightly wins this season${most}`;
  }
  if (l.pts <= 6) return l.pts === 0 ? "It took no points at all" : `It took only ${times(l.pts, "point")}`;
  if (past.seasonHigh && past.games >= 10) return `It was a season high, ${past.games} games in`;
  return null;
}

export function nightVerdict(night: Night, past: NightPast): NightVerdict {
  const [first] = night.players;
  const reasons = topReasons(first).map((i) => reasonFor(first, i));
  if (night.missing?.length) {
    const text = `${first.name} leads so far at ${signed(first.glue)}, ${how(first)}. ${stillToCome(night)}, so this can change.`;
    return { text, reasons, provisional: true };
  }
  const text = [opening(night), rarity(night, past), history(first, past)].filter(Boolean).join(". ");
  return { text: `${text}.`, reasons, provisional: false };
}

/** "Derrick White, +8.16: glue guy of Dec 23, 2026" */
export function nightTitle(night: Night): string {
  const [first, second] = night.players;
  const date = mediumDate(night.date);
  if (night.missing?.length) return `${first.name}, ${signed(first.glue)}: leading on ${date}`;
  if (second?.glue === first.glue) return `${first.name} and ${second.name}, ${signed(first.glue)}: glue guys of ${date}`;
  return `${first.name}, ${signed(first.glue)}: glue guy of ${date}`;
}

/** "PHX at MIN is still to come" */
export function stillToCome(night: Night): string {
  const games = (night.missing ?? []).map((g) => `${g.away} at ${g.home}`);
  return `${listOf(games)} ${games.length === 1 ? "is" : "are"} still to come`;
}

function listOf(items: string[]): string {
  return items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

// ---------------------------------------------------------------- player seasons

/** Minutes played this season by someone short of the bar, and the bar. */
export type Standing = { min: number; bar: number };

const standingText = ({ min, bar }: Standing) =>
  `Played ${count(Math.floor(min))} of the ${count(bar)} minutes it takes to qualify this season`;

export type SeasonFacts = {
  season: PlayerSeason;
  /** Rank among players at STAR_USAGE or more, when this season is one of them. */
  star: { rank: number; of: number } | null;
  /** At least half of his seasons were at STAR_USAGE or more. */
  carried: boolean;
  /** This season's minutes, when he has some but this is an older season. */
  standing: Standing | null;
  /** The career, for a player whose last game is behind them. */
  career: { glue: number; rank: number; of: number; since: string } | null;
};

/** Season contributions by name. A credit that hurt is a lack of it; a debit that helped is an absence. */
function cause(c: number[], i: number): string {
  const credit = COMPONENTS[i].side === "credit";
  const expected = credit === c[i] > 0;
  if (i === USAGE_INDEX) return expected ? "usage" : "low usage";
  return expected ? words(i).bare : `${credit ? "a lack of" : "few"} ${words(i).bare}`;
}

function sentence(causes: string[], verb: "help" | "hurt"): string {
  const singular = causes.length === 1 && (causes[0].endsWith("usage") || causes[0].startsWith("a lack"));
  return `${listOf(causes)} ${verb}${singular ? "s" : ""} most`;
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** What helped a season most and what hurt it most, larger first. */
export function seasonCauses(s: PlayerSeason): { label: string; value: number }[] {
  const ranked = order(s.c);
  return [ranked[0], ranked.at(-1)!]
    .map((i) => ({ label: capital(cause(s.c, i)), value: s.c[i] }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
}

export function seasonVerdict({ season: s, star, carried, standing, career }: SeasonFacts): string {
  const when = s.inProgress ? "this season" : `in ${s.season}`;
  const first =
    s.rank === 1
      ? `The highest GLUE of ${s.of} players ${when}`
      : `${ordinal(s.rank)} of ${s.of} ${when}`;

  const ranked = order(s.c);
  const lead = Math.abs(s.glue) < CLOSE ? 1 : 2;
  const up = ranked.filter((i) => s.c[i] > 0).slice(0, s.glue > 0 ? lead : 1);
  const down = ranked.reverse().filter((i) => s.c[i] < 0).slice(0, s.glue > 0 ? 1 : lead);
  const parts = [
    { list: up, verb: "help" as const },
    { list: down, verb: "hurt" as const },
  ].filter((p) => p.list.length > 0);
  if (s.glue < 0) parts.reverse();
  const why = capital(parts.map((p) => sentence(p.list.map((i) => cause(s.c, i)), p.verb)).join("; "));

  const text = [first, why];
  if (career) {
    text.unshift(`Career GLUE of ${signed(career.glue)}, ${ordinal(career.rank)} of ${count(career.of)} players since ${career.since}`);
  }
  if (star) {
    const among =
      star.of === 1
        ? `This was the only player at ${STAR_USAGE}% usage or more`
        : `That is ${ordinal(star.rank)} among the ${star.of} players at ${STAR_USAGE}% usage or more`;
    text.splice(career ? 2 : 1, 0, among);
  }
  if (s.glue < 0 && (star || carried)) text.push("GLUE marks down players who carry an offense, by design");
  if (standing) text.push(standingText(standing));
  return `${text.join(". ")}.`;
}

/** One player's score on one board, for a card that stands alone: "Helped most by 4 steals, hurt most by 43.6% usage." */
export function lineVerdict(l: Line): string {
  const ranked = order(l.c);
  const parts: string[] = [];
  if (l.c[ranked[0]] > 0) parts.push(`helped most by ${rowLabel(l, ranked[0])}`);
  const worst = ranked.at(-1)!;
  if (l.c[worst] < 0) parts.push(`hurt most by ${rowLabel(l, worst)}`);
  return parts.length > 0 ? `${capital(parts.join(", "))}.` : "";
}

/** For a player who has not qualified this season: his latest night, and how far off he is. */
export function latestVerdict(l: Line, of: number, date: string, standing: Standing | null): string {
  const game = l.opp ? ` ${l.home ? "against" : "at"} ${l.opp}` : "";
  const text = `${ordinal(l.rank)} of ${of} on ${mediumDate(date)}${game}. ${lineVerdict(l)}`;
  return standing ? `${text} ${standingText(standing)}.` : text;
}

/** The same for a picture: the top reasons and the biggest cost, each with what it moved the score by. */
export function lineRows(l: Line, reasons = 1): { label: string; value: number }[] {
  const ranked = order(l.c);
  return [...ranked.slice(0, reasons), ranked.at(-1)!].map((i) => ({ label: capital(rowLabel(l, i)), value: l.c[i] }));
}

/** A count on the wrong side of average gets an "only": few fouls help, few steals hurt. */
function rowLabel(l: Line, i: number): string {
  if (i === USAGE_INDEX && l.c[i] < 0) return `${componentValue(i, l.v[i])}% usage`;
  const few = i !== USAGE_INDEX && l.v[i] > 0 && (COMPONENTS[i].side === "credit") === l.c[i] < 0;
  return `${few ? "only " : ""}${reasonFor(l, i)}`;
}

/** For a player with single games but no qualified season. */
export function gamesVerdict(games: PlayerGame[], since: string, standing: Standing | null): string {
  const best = games.reduce((a, g) => (g.glue > a.glue ? g : a));
  const where = `${signed(best.glue)} on ${mediumDate(best.date)}, ${ordinal(best.rank)} of ${best.of} that night`;
  const which =
    games.length === 1
      ? `The only game at 15+ minutes since ${month(since)} scored`
      : `The best of ${games.length} games at 15+ minutes since ${month(since)} is`;
  const text = `No qualified season by GLUE yet. ${which} ${where}.`;
  return standing ? `${text} ${standingText(standing)}.` : text;
}
