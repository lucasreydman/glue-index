// A player's last ten scored games. Shared by the data build and the player page.
import type { PlayerGame } from "./types.ts";

export const FORM_GAMES = 10;

export type FormBar = Pick<PlayerGame, "date" | "opp" | "home" | "glue">;

export type Form = {
  /** Mean night score over the last ten games. */
  avg: number;
  /** Oldest first. */
  bars: FormBar[];
};

/** `rank` is his place on the season board, or null below the minutes it asks for. */
export type FormRow = Form & { id: string; name: string; team: string; rank: number | null };

/** public/data/form.json */
export type FormBoard = {
  season: string;
  /** First game in any row, and the newest scored night. */
  from: string;
  through: string;
  rows: FormRow[];
  /** Whoever has finished first on the most nights. */
  firsts: { nights: number; players: { id: string; name: string }[] } | null;
};

const mean = (games: { glue: number }[]) => Math.round((games.reduce((t, g) => t + g.glue, 0) / games.length) * 100) / 100;

/** Null until there are ten games in `season`. `games` is oldest first. */
export function formOf(games: PlayerGame[], season: string): Form | null {
  const played = games.filter((g) => g.season === season);
  if (played.length < FORM_GAMES) return null;
  const last = played.slice(-FORM_GAMES);
  return {
    avg: mean(last),
    bars: last.map(({ date, opp, home, glue }) => ({ date, opp, home, glue })),
  };
}
