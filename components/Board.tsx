import { getNight, getSeason } from "@/lib/data";
import { mediumDate } from "@/lib/format";
import { type Scope, where } from "@/lib/scope";
import type { Line } from "@/lib/types";
import { BoardTable, type BoardRow } from "./BoardTable";
import { Lead } from "./Lead";

type Props = {
  /** The view, then its date or season: "night-2026-12-23", "stars-2025-26". */
  id: string;
  lines: Line[];
  kind: "night" | "season";
  runnersTitle: string;
  tableTitle: string;
  /** Shown between the leaders and the table. */
  between?: React.ReactNode;
};

/** The averages behind a board, and how to refer to it from elsewhere. */
async function source(id: string, kind: Props["kind"]) {
  const key = id.slice(id.indexOf("-") + 1);
  if (kind === "night") {
    const { baseline, games, players } = await getNight(key);
    const scope: Scope = { path: `/night/${key}`, when: `on ${mediumDate(key)}`, of: players.length };
    return { mean: baseline.mean, sd: baseline.sd, games, players, scope };
  }
  const { mean, sd, players, inProgress } = await getSeason(key);
  const scope: Scope = {
    path: `/season/${key}`,
    when: `in ${key}${inProgress ? " so far" : ""}`,
    of: players.length,
  };
  return { mean, sd, games: [], players, scope };
}

/** A leaderboard: the leader's ledger, the next nine, then every qualified player. */
export async function Board({ id, lines, kind, runnersTitle, tableTitle, between }: Props) {
  const { mean, sd, games, players, scope } = await source(id, kind);
  // Stars are ranked among themselves here, but a shared link opens the full board.
  const overall = new Map(lines.length < players.length ? players.map((p) => [p.id, p.rank]) : []);
  const ranked = lines.map((l) => (overall.has(l.id) ? { ...l, overall: overall.get(l.id) } : l));

  const rows: BoardRow[] = ranked.map((l: Line & { overall?: number }) => ({
    rank: l.rank,
    overall: l.overall,
    id: l.id,
    name: l.name,
    team: l.team,
    where: where(l),
    min: l.min,
    gp: l.gp,
    glue: l.glue,
    v: l.v,
    pts: l.pts,
    reb: l.reb,
    ast: l.ast,
  }));
  return (
    <>
      <Lead lines={ranked} kind={kind} runnersTitle={runnersTitle} mean={mean} scope={scope} />
      {between}
      <BoardTable
        id={id}
        rows={rows}
        kind={kind}
        title={tableTitle}
        mean={mean}
        sd={sd}
        games={games.map((g) => ({ id: g.id, home: g.home, away: g.away }))}
        scope={scope}
      />
    </>
  );
}
