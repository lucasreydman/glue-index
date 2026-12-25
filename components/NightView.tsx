import Link from "next/link";
import { getForm, getIndex, getNight, getSeason } from "@/lib/data";
import { count, dateRange, easternDate, easternTime, longDate } from "@/lib/format";
import { Board } from "./Board";
import { TeamLogo } from "./Face";
import { GlueLine } from "./GlueLine";
import { HomeKicker, OffNightForm } from "./OffNightForm";
import { Page } from "./Page";
import { DateNav } from "./Pickers";
import { Tonight } from "./Tonight";
import { Verdict } from "./Verdict";

export async function NightView({ date, home = false }: { date: string; home?: boolean }) {
  const [night, index] = await Promise.all([getNight(date), getIndex()]);
  const newest = home && (await getSeason(index.seasons[0]));
  const form = home && (await getForm());
  const over = newest && newest.season === night.season && !newest.inProgress;
  const year = date.slice(0, 4);
  const { games, players, baseline } = night;
  const missing = night.missing?.length ?? 0;
  const total = games.length + missing;
  const [weekday, day] = longDate(date).split(", ");

  return (
    <Page id={`night-${date}`}>
      <header className="page-head">
        <div>
          <p className="meta">{home ? <HomeKicker latest={date} over={!!over} /> : "Glue guys of the night"}</p>
          <h1 className="page-title">
            {weekday},{" "}
            <span className="nowrap">
              {day} <span className="page-title-dim">{year}</span>
            </span>
          </h1>
          <GlueLine />
          <p className="page-sub page-facts">
            <span className="nowrap">
              {missing > 0 && `${games.length} of `}
              {total} {total === 1 ? "game" : "games"}
              {missing > 0 && " in"}
            </span>{" "}
            · <span className="nowrap">{players.length} players at 15+ minutes</span>
            {/* A new night can be live before the season totals are pulled again: say nothing until they are. */}
            {home && easternDate(index.updatedAt) > date && (
              <>
                {" "}
                · <span className="nowrap">updated {easternTime(index.updatedAt)}</span>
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
                <TeamLogo code={g.away} size={18} />
                {g.away} {g.awayPts}
              </span>
              <span className={g.homePts > g.awayPts ? "won" : undefined}>
                <TeamLogo code={g.home} size={18} />
                {g.home} {g.homePts}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div id="slate">
        <Board
          id={`night-${date}`}
          lines={players}
          kind="night"
          runnersTitle="Next nine"
          tableTitle="Full slate"
          between={
            home && (
              <>
                <Tonight />
                {form && <OffNightForm latest={date} empty={games.length === 0} />}
              </>
            )
          }
          verdict={night.verdict && <Verdict text={night.verdict.text} />}
        />
      </div>

      <p className="baseline">
        Scored against {count(baseline.games)} player-games, {dateRange(baseline.from, baseline.to)}
      </p>
    </Page>
  );
}
