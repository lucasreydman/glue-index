// The one small file the search dialog reads: every player with a page, best known first.
import { readdir } from "node:fs/promises";
import path from "node:path";
import type { FinderPlayer } from "../../lib/finder.ts";
import type { PlayerFile } from "../../lib/types.ts";
import { RAW, readJson } from "./pbp.ts";
import type { RawSeason } from "./pbp.ts";

type Known = { sec: number; last: string; team: string };

/** This season's players before the rest, then by minutes played in every season on file, qualified or not. */
export async function finderPlayers(files: Iterable<PlayerFile>): Promise<FinderPlayer[]> {
  const known = new Map<string, Known>();
  let latest = "";
  for (const file of (await readdir(path.join(RAW, "seasons"))).sort()) {
    const { season, players } = await readJson<RawSeason>(path.join(RAW, "seasons", file));
    latest = season;
    for (const p of players) {
      known.set(p.id, { sec: (known.get(p.id)?.sec ?? 0) + p.sec, last: season, team: p.team });
    }
  }

  const rows = [...files].map((f) => {
    const k = known.get(f.id) ?? { sec: 0, last: "", team: "" };
    const game = f.games.at(-1);
    // Season totals keep a traded player's old team for a while, so his latest game decides.
    if (game && game.season >= k.last) Object.assign(k, { last: game.season, team: game.team });
    return { id: f.id, name: f.name, ...k };
  });
  rows.sort((a, b) => Number(b.last === latest) - Number(a.last === latest) || b.sec - a.sec || a.id.localeCompare(b.id));
  return rows.map((r) => (r.last === latest ? [r.id, r.name, r.team] : [r.id, r.name, r.team, r.last]));
}
