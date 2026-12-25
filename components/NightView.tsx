import Link from "next/link";
import { getIndex, getNight } from "@/lib/data";
import { count, dateRange, easternTime, longDate } from "@/lib/format";
import { Board } from "./Board";
import { GlueLine } from "./GlueLine";
import { OffNightForm } from "./OffNightForm";
import { Page } from "./Page";
import { DateNav } from "./Pickers";
import { Updated } from "./Updated";
import { Verdict } from "./Verdict";

export async function NightView({ date, home = false }: { date: string; home?: boolean }) {
  const [night, index] = await Promise.all([getNight(date), getIndex()]);
  const year = date.slice(0, 4);
  const { games, players, baseline } = night;
  const missing = night.missing?.length ?? 0;
  const total = games.length + missing;

  return (
    <Page id={`night-${date}`}>
      <header className="page-head">
        <div>
          <p className="meta">Glue guys of the night</p>
          <h1 className="page-title">
            {longDate(date)} <span className="page-title-dim">{year}</span>
          </h1>
          {night.verdict && <Verdict text={night.verdict.text} name={players[0].name} href={`/player/${players[0].id}`} />}
          <GlueLine />
          <p className="page-sub page-facts">
            <span className="nowrap">
              {missing > 0 && `${games.length} of `}
              {total} {total === 1 ? "game" : "games"}
              {missing > 0 && " in"}
            </span>{" "}
            · <span className="nowrap">{players.length} players at 15+ minutes</span>
            {home && (
              <>
                {" "}
                · <Updated latest={date} at={easternTime(index.updatedAt)} />
              </>
            )}
          </p>
        </div>
        <DateNav date={date} dates={index.nights} />
      </header>

      <ul className="scores" aria-label="Final scores">
        {games.map((g) => (
          <li key={g.id}>
            <Link href={`/night/${date}?game=${g.home}#slate`} prefetch={false}>
              <span className={g.awayPts > g.homePts ? "won" : undefined}>
                {g.away} {g.awayPts}
              </span>
              <span className={g.homePts > g.awayPts ? "won" : undefined}>
                {g.home} {g.homePts}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {home && <OffNightForm latest={date} empty={games.length === 0} />}

      <div id="slate">
        <Board id={`night-${date}`} lines={players} kind="night" runnersTitle="Next nine" tableTitle="Full slate" />
      </div>

      <p className="baseline">
        Scored against {count(baseline.games)} player-games, {dateRange(baseline.from, baseline.to)}
      </p>
    </Page>
  );
}
