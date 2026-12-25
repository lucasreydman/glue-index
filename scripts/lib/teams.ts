// The thirty team pages: who is on each team now, its last game, and who led its last ten.
import path from "node:path";
import type { TeamGame, TeamList, TeamPage, TeamPlayer } from "../../lib/teamTypes.ts";
import { TEAMS } from "../../lib/teams.ts";
import { teamVerdict } from "../../lib/teamVerdict.ts";
import type { Line, Night, SeasonBoard } from "../../lib/types.ts";
import { writeJson } from "./pbp.ts";

const RECENT = 10;

/** `nights` must be oldest first. A player's team is the one on his board line: that of his latest night. */
export function buildTeams(board: SeasonBoard, nights: Night[]): { pages: TeamPage[]; list: TeamList } {
  const { season, inProgress, asOf } = board;
  const of = board.players.length;

  const scores = new Map<string, number[]>();
  const teams = new Map<string, Set<string>>();
  for (const night of nights) {
    if (night.season !== season) continue;
    for (const l of night.players) {
      scores.set(l.id, [...(scores.get(l.id) ?? []), l.glue]);
      teams.set(l.id, (teams.get(l.id) ?? new Set()).add(l.team));
    }
  }

  const pages = TEAMS.map((team): TeamPage => {
    const { code } = team;
    const played = nights.flatMap((night) => {
      const game = night.games.find((g) => g.home === code || g.away === code);
      const lines = night.players.filter((l) => l.team === code);
      return game && lines.length > 0 ? [{ night, game, lines }] : [];
    });
    const inSeason = played.filter((p) => p.night.season === season);
    const latest = played.at(-1);

    const players = board.players
      .filter((l) => l.team === code)
      .map((l): TeamPlayer => {
        const last = (scores.get(l.id) ?? []).slice(-RECENT);
        const others = [...(teams.get(l.id) ?? [])].filter((t) => t !== code);
        return {
          ...l,
          recent: last.length > 0 ? { games: last.length, glue: last.reduce((a, b) => a + b, 0) / last.length } : null,
          // a tie for the best score counts for both
          led: inSeason.filter((p) => p.lines.some((x) => x.id === l.id && x.glue === p.lines[0].glue)).length,
          ...(others.length > 0 && { teams: [...others, code] }),
        };
      });

    return {
      code,
      season,
      inProgress,
      asOf,
      of,
      games: inSeason.length,
      verdict: teamVerdict({ team, players, of, season, inProgress }),
      players,
      last: latest
        ? { date: latest.night.date, game: latest.game, of: latest.night.players.length, lines: latest.lines }
        : null,
      recent: inSeason
        .slice(-RECENT)
        .reverse()
        .map(({ night, game, lines: [best] }): TeamGame => ({
          date: night.date,
          game,
          best: { ...pick(best), of: night.players.length },
        })),
    };
  });

  const list: TeamList = {
    season,
    inProgress,
    of,
    teams: pages
      .map((p) => ({ code: p.code, last: p.last?.date ?? null, best: p.players[0] ? pick(p.players[0]) : null }))
      // the best first, and a team with nobody qualified last
      .sort((a, b) => (a.best?.rank ?? Infinity) - (b.best?.rank ?? Infinity) || a.code.localeCompare(b.code)),
  };
  return { pages, list };
}

const pick = ({ id, name, glue, rank }: Line) => ({ id, name, glue, rank });

export async function writeTeams(site: string, board: SeasonBoard, nights: Night[]): Promise<void> {
  const { pages, list } = buildTeams(board, nights);
  await writeJson(path.join(site, "teams", "index.json"), list);
  for (const p of pages) await writeJson(path.join(site, "teams", `${p.code}.json`), p);
  const placed = pages.reduce((n, p) => n + p.players.length, 0);
  console.log(`teams: ${pages.length}, with ${placed} of ${list.of} qualified players`);
}
