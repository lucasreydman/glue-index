import type { Game, Line } from "./types.ts";

/** A qualified player on his current team. `rank` is his rank in the league. */
export type TeamPlayer = Line & {
  /** Average of his last single-night scores, and how many nights that covers (10 at most). */
  recent: { games: number; glue: number } | null;
  /** Team games this season in which he had the team's best score. */
  led: number;
  /** Every team his season total covers, in order. Only for a traded player. */
  teams?: string[];
};

/** One of the team's games, with its best score at 15+ minutes. */
export type TeamGame = {
  date: string;
  game: Game;
  best: { id: string; name: string; glue: number; rank: number; of: number };
};

export type TeamPage = {
  code: string;
  season: string;
  inProgress: boolean;
  asOf: string | null;
  /** Qualified players in the league. */
  of: number;
  /** Games played this season with player scores stored. */
  games: number;
  verdict: string;
  players: TeamPlayer[];
  last: { date: string; game: Game; of: number; lines: Line[] } | null;
  /** The last ten games of the season, newest first. */
  recent: TeamGame[];
};

/** One row of /teams. `best` is null while nobody on the team has enough minutes. */
export type TeamSummary = {
  code: string;
  last: string | null;
  best: Pick<Line, "id" | "name" | "glue" | "rank"> | null;
};

export type TeamList = { season: string; inProgress: boolean; of: number; teams: TeamSummary[] };
