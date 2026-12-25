import { getIndex, getNight, getSeason } from "./data";
import { ordinal, shortDate, signed } from "./format";
import { type Scope, context, scopeOf, shareLink, where } from "./scope";
import type { Line } from "./types";

/** One player's score on one night or in one season: everything the shared page and its preview image say. */
export type Scorecard = {
  line: Line;
  mean: number[];
  scope: Scope;
  /** "Wed, Dec 23, 2026" or "2025-26 season". */
  kicker: string;
  detail: string;
  place: string;
  /** For the link preview. */
  heading: string;
};

type Found = { line: Line; mean: number[]; scope: Scope; kicker: string; kind: "night" | "season" };

function build({ line, mean, scope, kicker, kind }: Found): Scorecard {
  const place = `${ordinal(line.rank)} of ${scope.of} players`;
  return {
    line,
    mean,
    scope,
    kicker,
    detail: `${where(line)} · ${context(line, kind)}`,
    place,
    heading: `${line.name}, ${signed(line.glue)} GLUE ${scope.when}`,
  };
}

/** Null when there is no such night, or the player has no score on it. */
export async function nightCard(date: string, id: string): Promise<Scorecard | null> {
  if (!(await getIndex()).nights.includes(date)) return null;
  const night = await getNight(date);
  const line = night.players.find((l) => l.id === id);
  if (!line) return null;
  return build({
    line,
    mean: night.baseline.mean,
    scope: scopeOf.night(date, night.players.length),
    kicker: `${shortDate(date)}, ${date.slice(0, 4)}`,
    kind: "night",
  });
}

export async function seasonCard(season: string, id: string): Promise<Scorecard | null> {
  if (!(await getIndex()).seasons.includes(season)) return null;
  const { mean, players, inProgress } = await getSeason(season);
  const line = players.find((l) => l.id === id);
  if (!line) return null;
  const kicker = `${season} season${inProgress ? " so far" : ""}`;
  return build({ line, mean, scope: scopeOf.season(season, players.length, inProgress), kicker, kind: "season" });
}

export const cardShare = (card: Scorecard) => shareLink(card.scope, card.line);
