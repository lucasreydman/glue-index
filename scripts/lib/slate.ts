// The night's full slate from ESPN's scoreboard: a second opinion on which games were played, because
// pbpstats sometimes lists a game a day late or not at all. Best effort, null means "do not know".
import type { Matchup } from "./pbp.ts";

const URL = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard";

/** ESPN codes that differ from the ones pbpstats uses. */
const RENAMED: Record<string, string> = { GS: "GSW", NO: "NOP", NY: "NYK", SA: "SAS", UTAH: "UTA", WSH: "WAS" };
const TEAMS = new Set(
  ("ATL BKN BOS CHA CHI CLE DAL DEN DET GSW HOU IND LAC LAL MEM MIA MIL MIN NOP NYK " +
    "OKC ORL PHI PHX POR SAC SAS TOR UTA WAS").split(" "),
);
/** Listed on the day but not going to be played on it. */
const OFF = new Set(["STATUS_POSTPONED", "STATUS_CANCELED", "STATUS_FORFEIT", "STATUS_SUSPENDED"]);

export type Slate = { final: Matchup[]; pending: Matchup[] };

type EspnEvent = {
  season?: { type?: number };
  status?: { type?: { name?: string; state?: string } };
  competitions?: {
    notes?: { headline?: string }[];
    competitors?: { homeAway?: string; team?: { abbreviation?: string } }[];
  }[];
};
export type EspnDay = { events?: EspnEvent[]; leagues?: { calendarIsWhitelist?: boolean; calendar?: unknown[] }[] };

/** Regular season games of one scoreboard. Throws on anything it does not recognise. */
export function parseSlate(day: EspnDay, date: string): Slate {
  if (!Array.isArray(day.events)) throw new Error("no events list");
  const slate: Slate = { final: [], pending: [] };
  for (const event of day.events) {
    if (typeof event.season?.type !== "number") throw new Error("event without a season type");
    if (event.season.type !== 2) continue;
    const game = event.competitions?.[0];
    // The Cup final counts for no season stats, and pbpstats leaves it out as well.
    if (game?.notes?.[0]?.headline === "NBA Cup Championship") continue;
    const team = (side: string) => {
      const code = game?.competitors?.find((c) => c.homeAway === side)?.team?.abbreviation ?? "";
      return RENAMED[code] ?? code;
    };
    const matchup = { home: team("home"), away: team("away") };
    const known = [matchup.home, matchup.away].filter((t) => TEAMS.has(t)).length;
    if (known === 0) continue; // All-Star sides
    if (known === 1) throw new Error(`unknown team in ${matchup.away} at ${matchup.home}`);
    const { name = "", state } = event.status?.type ?? {};
    if (name === "STATUS_FINAL") slate.final.push(matchup);
    else if (OFF.has(name)) continue;
    else if (state === "pre" || state === "in") slate.pending.push(matchup);
    else throw new Error(`unknown status ${name}`);
  }
  // The calendar names every day with games, so an empty answer for one of them is a fault, not a day off.
  const league = day.leagues?.[0];
  const isGameDay = league?.calendarIsWhitelist && league.calendar?.some((d) => String(d).startsWith(date));
  if (day.events.length === 0 && isGameDay) throw new Error("no events on a listed game day");
  return slate;
}

export async function fetchSlate(date: string): Promise<Slate | null> {
  try {
    const res = await fetch(`${URL}?dates=${date.replaceAll("-", "")}`, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseSlate((await res.json()) as EspnDay, date);
  } catch (err) {
    console.warn(`ESPN slate for ${date}: ${err}, using pbpstats alone`);
    return null;
  }
}
