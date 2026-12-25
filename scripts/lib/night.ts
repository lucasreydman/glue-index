// Turning one date's API answers into a night file, and refusing the ones that would do harm. Pure functions.
import { checkFields } from "./fields.ts";
import { FIELDS } from "./pbp.ts";
import type { Matchup, RawGame, RawNight, RawPlayer } from "./pbp.ts";

/** A pair of teams meets at most once a day. Order-free, because sources disagree on neutral-site hosts. */
export const pair = (g: Matchup) => [g.home, g.away].sort().join("-");

/** Games where both teams have rows and each team's player points add up to its final score. */
export function completeGames(games: RawGame[], players: RawPlayer[]): RawGame[] {
  const points = new Map<string, number>();
  for (const p of players) points.set(p.team, (points.get(p.team) ?? 0) + p.pts);
  return games.filter((g) => points.get(g.home) === g.homePts && points.get(g.away) === g.awayPts);
}

/** The games of `slate` that are not in `games`, in a fixed order. */
export function notIn(slate: Matchup[], games: Matchup[]): Matchup[] {
  const have = new Set(games.map(pair));
  const out = new Map<string, Matchup>();
  for (const g of slate) if (!have.has(pair(g))) out.set(pair(g), { home: g.home, away: g.away });
  return [...out.values()].sort((a, b) => a.home.localeCompare(b.home));
}

/** Only games that check out are kept, with their players. The rest of the slate is listed as missing. */
export function assembleNight(
  season: string,
  date: string,
  scheduled: RawGame[],
  slate: Matchup[],
  rows: RawPlayer[],
): RawNight {
  const games = completeGames(scheduled, rows);
  const teams = new Set(games.flatMap((g) => [g.home, g.away]));
  const players = rows.filter((p) => teams.has(p.team));
  const missing = notIn([...slate, ...scheduled], games);
  return { date, season, games, ...(missing.length > 0 && { missing }), fields: [...FIELDS], players };
}

/** Throws unless `next` is safe to store in place of `stored`. */
export function checkNight(next: RawNight, stored?: RawNight) {
  checkFields(next.players, next.games.length, next.date, next.season);
  if (!stored) return;
  // Compare with what was sound in the stored file: a bad game in it is no reason to keep it.
  const sound = completeGames(stored.games, stored.players);
  const lostGames = notIn(sound, next.games);
  if (lostGames.length > 0) {
    throw new Error(`${next.date}: pull lost ${lostGames.map((g) => `${g.away} at ${g.home}`).join(", ")}`);
  }
  const teams = new Set(sound.flatMap((g) => [g.home, g.away]));
  const ids = new Set(next.players.map((p) => p.id));
  const lost = stored.players.filter((p) => teams.has(p.team) && !ids.has(p.id));
  if (lost.length > 0) throw new Error(`${next.date}: pull lost ${lost.map((p) => p.name).join(", ")}`);
}

/** Same content, whatever order the API listed the players in. */
export function sameNight(a: RawNight, b?: RawNight): boolean {
  const key = (n: RawNight) =>
    JSON.stringify({ ...n, players: [...n.players].sort((x, y) => x.id.localeCompare(y.id)) });
  return b !== undefined && key(a) === key(b);
}
