// Who has been good lately: the ten best averages over each player's last ten scored games.
// A description and not a forecast: replaying 2025-26, the full season predicted the next ten games better.
import { type FormBoard, type FormRow, formOf } from "../../lib/form.ts";
import type { Night, PlayerFile } from "../../lib/types.ts";

const ROWS = 10;
/** Someone who has not played for this long is out, whatever the last ten games said. */
const RECENT_DAYS = 10;

const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

/** `nights` oldest first. Null out of season, and early on before ten players have ten games. */
export function buildForm(files: PlayerFile[], nights: Night[], inProgress?: string): FormBoard | null {
  const through = nights.at(-1)?.date;
  if (!inProgress || !through) return null;

  const rows: FormRow[] = [];
  for (const f of files) {
    const last = f.games.at(-1);
    if (!last || daysBetween(last.date, through) > RECENT_DAYS) continue;
    const form = formOf(f.games, inProgress);
    const rank = f.seasons.find((s) => s.season === inProgress)?.rank ?? null;
    if (form) rows.push({ id: f.id, name: f.name, team: last.team, rank, ...form });
  }
  if (rows.length < ROWS) return null;
  rows.sort((a, b) => b.avg - a.avg || (a.rank ?? 1000) - (b.rank ?? 1000));
  const top = rows.slice(0, ROWS);

  // As in the verdicts: a tie counts for both, and a night with a game missing counts for nobody.
  const wins = new Map<string, number>();
  for (const night of nights) {
    if (night.season !== inProgress || night.missing?.length) continue;
    for (const l of night.players) {
      if (l.glue !== night.players[0].glue) break;
      wins.set(l.id, (wins.get(l.id) ?? 0) + 1);
    }
  }
  const most = Math.max(0, ...wins.values());
  const names = new Map(files.map((f) => [f.id, f.name]));
  const players = [...wins].filter(([, n]) => n === most).map(([id]) => ({ id, name: names.get(id)! }));

  return {
    season: inProgress,
    from: top.map((r) => r.bars[0].date).sort()[0],
    through,
    rows: top,
    firsts: most > 1 ? { nights: most, players } : null,
  };
}
