// The closest profiles in a season: the smallest distance across the 14 contributions.
import type { PlayerFile, SeasonBoard } from "../../lib/types.ts";

const SHOWN = 3;
/** Nine players in ten have someone nearer than this. Beyond it the "match" is no match: Jokić gets Jeremiah Fears. */
const FAR = 2;

/** For each player's newest qualified season, the one the player page leads with. */
export function addSimilar(files: Iterable<PlayerFile>, boards: SeasonBoard[]): void {
  const bySeason = new Map(boards.map((b) => [b.season, b.players]));
  for (const f of files) {
    const own = f.seasons.at(-1);
    if (!own) continue;
    f.similar = bySeason
      .get(own.season)!
      .filter((l) => l.id !== f.id)
      .map((l) => ({ l, far: Math.hypot(...l.c.map((x, i) => x - own.c[i])) }))
      .filter((x) => x.far <= FAR)
      .sort((a, b) => a.far - b.far)
      .slice(0, SHOWN)
      .map(({ l }) => ({ id: l.id, name: l.name, team: l.team, glue: l.glue }));
  }
}
