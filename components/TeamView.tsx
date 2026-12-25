import Link from "next/link";
import { ordinal, shortDate, signed } from "@/lib/format";
import type { TeamGame, TeamPage } from "@/lib/teamTypes";
import type { Game } from "@/lib/types";
import { Face, TeamLogo } from "./Face";
import { Strip, stripScale } from "./Strip";

const list = (items: string[]) => (items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const tone = (glue: number) => (glue < 0 ? "down" : "up");

/** Every qualified player on the team. The score opens his ledger on the season board. */
export function Roster({ team }: { team: TeamPage }) {
  const scale = stripScale(team.players);
  return (
    <ol className="roster">
      {team.players.map((p, i) => (
        <li key={p.id}>
          <span className="num runner-rank">{i + 1}</span>
          <Face id={p.id} name={p.name} size={44} eager={i < 3} />
          <span className="roster-who">
            <Link href={`/player/${p.id}`}>{p.name}</Link>
            <span className="runner-team">
              {ordinal(p.rank)} of {team.of}
              {p.led > 0 && ` · team best in ${p.led} ${p.led === 1 ? "game" : "games"}`}
            </span>
            {p.teams && <span className="runner-team">Season score covers {list(p.teams)}</span>}
          </span>
          <span className="roster-form">
            {p.recent && (
              <>
                <span className={`num ${tone(p.recent.glue)}`}>{signed(p.recent.glue)}</span> last {p.recent.games}
              </>
            )}
          </span>
          <Strip c={p.c} scale={scale} />
          <Link
            href={`/season/${team.season}?p=${p.id}`}
            prefetch={false}
            className={`num runner-score ${p.glue < 0 ? "down" : ""}`}
          >
            <span className="sr-only">Season ledger for {p.name}, </span>
            {signed(p.glue)}
          </Link>
        </li>
      ))}
    </ol>
  );
}

function Side({ code, points, won }: { code: string; points: number; won: boolean }) {
  return (
    <span className={won ? "won" : undefined}>
      <TeamLogo code={code} size={36} />
      {code} <b>{points}</b>
    </span>
  );
}

/** The final score, then the team's players that night. */
export function LastGame({ last }: { last: NonNullable<TeamPage["last"]> }) {
  const { date, game: g, lines, of } = last;
  return (
    <>
      <Link className="last-score" href={`/night/${date}?game=${g.home}#slate`} prefetch={false}>
        <Side code={g.away} points={g.awayPts} won={g.awayPts > g.homePts} />
        <Side code={g.home} points={g.homePts} won={g.homePts > g.awayPts} />
      </Link>
      <ol className="last-lines">
        {lines.map((l) => (
          <li key={l.id}>
            <Link href={`/night/${date}?p=${l.id}`} prefetch={false}>
              <Face id={l.id} name={l.name} size={28} />
              <span>{l.name}</span>
              <span className="num game-rank">
                {l.rank} of {of}
              </span>
              <span className={`num runner-score ${l.glue < 0 ? "down" : ""}`}>{signed(l.glue)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}

function result(code: string, g: Game): string {
  const home = g.home === code;
  const [us, them] = home ? [g.homePts, g.awayPts] : [g.awayPts, g.homePts];
  return `${us > them ? "Won" : "Lost"} ${us}-${them} ${home ? "vs" : "at"} ${home ? g.away : g.home}`;
}

/** The team's best glue in each recent game. */
export function RecentBest({ code, games }: { code: string; games: TeamGame[] }) {
  return (
    <ol className="recent-best">
      {games.map(({ date, game, best }) => (
        <li key={date}>
          <Link className="card" href={`/night/${date}?p=${best.id}`} prefetch={false}>
            <span className="meta">{shortDate(date)}</span>
            <Face id={best.id} name={best.name} size={56} />
            <span className={`recent-score ${tone(best.glue)}`}>{signed(best.glue)}</span>
            <span className="recent-name">{best.name}</span>
            <span className="runner-team">{result(code, game)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
