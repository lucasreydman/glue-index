import Link from "next/link";
import { mediumDate, signed } from "@/lib/format";
import type { PlayerGame } from "@/lib/types";
import { TeamLogo } from "./Face";

const SHOWN = 10;

function Title({ children }: { children: string }) {
  return (
    <h2 className="section-title game-title">
      {children} <span className="meta">Night score</span>
    </h2>
  );
}

/** Each row is one link to that night with this player's line opened. */
function Games({ id, games }: { id: string; games: PlayerGame[] }) {
  return (
    <ol className="game-list">
      {games.map((g) => (
        <li key={g.date}>
          <Link className="game" href={`/night/${g.date}?p=${id}`} prefetch={false}>
            <span>{mediumDate(g.date)}</span>
            <span className="runner-team with-logo">
              <TeamLogo code={g.opp} size={18} />
              <span>
                {g.team} {g.home ? "vs" : "at"} {g.opp}
                <span className="game-dot"> · </span>
                <span className="game-min">{Math.round(g.min)} min</span>
              </span>
            </span>
            <span className="num game-rank">
              {g.rank} of {g.of}
            </span>
            <span className={`num runner-score ${g.glue < 0 ? "down" : ""}`}>{signed(g.glue)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

function Seasons({ id, games }: { id: string; games: PlayerGame[] }) {
  const seasons = [...new Set(games.map((g) => g.season))];
  return seasons.map((season) => (
    <div key={season} className="game-season">
      <h3 className="meta">{season}</h3>
      <Games id={id} games={games.filter((g) => g.season === season)} />
    </div>
  ));
}

export function BestNights({ id, games }: { id: string; games: PlayerGame[] }) {
  const good = games.filter((g) => g.glue > 0).sort((a, b) => b.glue - a.glue);
  if (good.length === 0) return null;
  return (
    <div>
      <Title>Best nights</Title>
      <Games id={id} games={good.slice(0, 8)} />
    </div>
  );
}

/** Every stored game, newest first. The browser folds the long tail, so it opens without JavaScript. */
export function GameLog({ id, games }: { id: string; games: PlayerGame[] }) {
  const newest = [...games].reverse();
  const rest = newest.slice(SHOWN);
  return (
    <div>
      <Title>Game log</Title>
      <Seasons id={id} games={newest.slice(0, SHOWN)} />
      {rest.length > 0 && (
        <details className="game-more">
          <summary>
            {rest.length} earlier {rest.length === 1 ? "game" : "games"}
          </summary>
          <Seasons id={id} games={rest} />
        </details>
      )}
    </div>
  );
}
