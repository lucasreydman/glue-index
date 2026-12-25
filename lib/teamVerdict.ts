// The sentence at the top of a team page, written from the numbers alone.
import { ordinal, signed } from "./format.ts";
import type { TeamPlayer } from "./teamTypes.ts";
import type { Team } from "./teams.ts";
import { seasonCauses } from "./verdict.ts";

type Facts = { team: Team; players: TeamPlayer[]; of: number; season: string; inProgress: boolean };

/** Two scores this near each other are called together. */
const CLOSE = 0.5;
/** Below this the best on a team is not far from the average player. */
const STANDOUT = 1;

export function teamVerdict({ team, players, of, season, inProgress }: Facts): string {
  const [first, second] = players;
  const when = inProgress ? "this season" : `in ${season}`;
  const them = `the ${team.name}`;
  if (!first) return `Nobody on ${them} has the minutes to qualify ${inProgress ? "yet " : ""}${when}.`;

  const place = `${ordinal(first.rank)} of ${of} qualified players`;
  if (first.glue <= 0) {
    return `Nobody holds ${them} together by GLUE ${when}: ${first.name} comes closest at ${signed(first.glue)}, ${place}.`;
  }
  if (first.glue < STANDOUT) {
    return `No standout glue guy on ${them} ${when}: ${first.name} leads at ${signed(first.glue)}, ${place}.`;
  }
  if (second && second.glue >= STANDOUT && first.glue - second.glue < CLOSE) {
    return `${first.name} and ${second.name} ${inProgress ? "hold" : "held"} ${them} together ${when}: ${signed(first.glue)} and ${signed(second.glue)} GLUE, ${ordinal(first.rank)} and ${ordinal(second.rank)} of ${of} qualified players.`;
  }
  const help = seasonCauses({ ...first, season, of, inProgress }).find((c) => c.value > 0);
  const why = help ? `, helped most by ${help.label.toLowerCase()}` : "";
  return `${first.name} ${inProgress ? "holds" : "held"} ${them} together ${when}: ${signed(first.glue)} GLUE, ${place}${why}.`;
}
