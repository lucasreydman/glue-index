import { count, ordinal, signed } from "./format";
import type { Line } from "./types";

/** Which board a score belongs to, for text and links that leave the page. */
export type Scope = {
  /** The dated address, never "/": tomorrow the home page shows another night. */
  path: string;
  /** "on Dec 23, 2026" or "in 2025-26". */
  when: string;
  /** Players ranked on that board. */
  of: number;
};

export function where(l: Pick<Line, "team" | "opp" | "home">): string {
  return l.opp ? `${l.team} ${l.home ? "vs" : "at"} ${l.opp}` : l.team;
}

export function context(l: Pick<Line, "min" | "gp" | "pts" | "reb" | "ast">, kind: "night" | "season"): string {
  if (kind === "night") return `${Math.round(l.min)} min · ${l.pts} pts, ${l.reb} reb, ${l.ast} ast`;
  return `${l.gp} games · ${count(l.min)} min`;
}

export function shareLink(scope: Scope, l: { id: string; name: string; glue: number; rank: number; overall?: number }) {
  const rank = ordinal(l.overall ?? l.rank);
  return {
    path: `${scope.path}?p=${l.id}`,
    text: `${l.name}: ${signed(l.glue)} GLUE, ${rank} of ${scope.of} ${scope.when}`,
  };
}
