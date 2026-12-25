import type { Metadata } from "next";
import Link from "next/link";
import { Face, TeamLogo } from "@/components/Face";
import { GlueLine } from "@/components/GlueLine";
import { Page } from "@/components/Page";
import { ShareButton } from "@/components/ShareButton";
import { LastGame, RecentBest, Roster } from "@/components/TeamView";
import { Verdict } from "@/components/Verdict";
import { getTeam } from "@/lib/data";
import { mediumDate, shortDate, signed } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { TEAMS, teamFor, teamName } from "@/lib/teams";

type Props = { params: Promise<{ abbr: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return TEAMS.map((t) => ({ abbr: t.code }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { abbr } = await params;
  const name = teamName(teamFor(abbr)!);
  const { season, players, verdict } = await getTeam(abbr);
  const [best] = players;
  return pageMeta({
    title: best ? `${name} glue guys, ${season}: ${best.name} ${signed(best.glue)}` : `${name} glue guys, ${season}`,
    description: verdict,
    path: `/team/${abbr}`,
    image: `/og/team/${abbr}`,
  });
}

export default async function TeamPage({ params }: Props) {
  const { abbr } = await params;
  const info = teamFor(abbr)!;
  const team = await getTeam(abbr);
  const { season, inProgress, asOf, players, last, recent, verdict } = team;
  const [best] = players;

  return (
    <Page id={`team-${abbr}`}>
      <header className="page-head">
        <div>
          <p className="meta">
            <Link href="/teams" className="team-all">
              All teams
            </Link>
          </p>
          <div className="team-title">
            <TeamLogo code={abbr} size={112} eager />
            <h1 className="page-title">
              <span className="page-title-dim">{info.city}</span> {info.name}
            </h1>
          </div>
          <Verdict text={verdict} name={best?.name} href={best && `/player/${best.id}`} />
          <GlueLine />
          <p className="page-sub page-facts">
            {players.length} qualified {players.length === 1 ? "player" : "players"} · {season}
            {inProgress && asOf ? ` through ${mediumDate(asOf)}` : " season"}
          </p>
          <div className="actions team-actions">
            <ShareButton path={`/team/${abbr}`} text={verdict} />
          </div>
        </div>
        {best && (
          <div className="team-best" aria-hidden="true">
            <Face id={best.id} name={best.name} size={176} eager />
            <span className={`figure ${best.glue < 0 ? "down" : ""}`}>{signed(best.glue)}</span>
          </div>
        )}
      </header>

      <div className="team-split">
        {players.length > 0 && (
          <section>
            <h2 className="section-title">
              {season} GLUE{inProgress ? " so far" : ""}
            </h2>
            <Roster team={team} />
            <p className="baseline">
              The season score covers every game at once. The last 10 is an average of single nights at 15+ minutes, on
              its own scale
            </p>
          </section>
        )}
        {last && (
          <section>
            <h2 className="section-title">Last game, {shortDate(last.date)}</h2>
            <LastGame last={last} />
          </section>
        )}
      </div>

      {recent.length > 0 && (
        <section className="board-section">
          <h2 className="section-title">
            Best glue in {recent.length === 1 ? "the last game" : `each of the last ${recent.length} games`}
          </h2>
          <RecentBest code={abbr} games={recent} />
        </section>
      )}
    </Page>
  );
}
