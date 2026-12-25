import type { Metadata } from "next";
import Link from "next/link";
import { Face, TeamLogo } from "@/components/Face";
import { GlueLine } from "@/components/GlueLine";
import { Page } from "@/components/Page";
import { getTeams } from "@/lib/data";
import { ordinal, signed, tone } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { teamFor } from "@/lib/teams";

export async function generateMetadata(): Promise<Metadata> {
  const { season, teams } = await getTeams();
  const top = teams.slice(0, 3).flatMap((t) => (t.best ? [`${teamFor(t.code)!.name}: ${t.best.name} ${signed(t.best.glue)}`] : []));
  return pageMeta({
    title: `Every NBA team's best glue guy, ${season}`,
    description: `The best glue guy on all 30 teams, ranked by GLUE. ${top.join(", ")}.`,
    path: "/teams",
    image: "/og/teams",
  });
}

export default async function TeamsPage() {
  const { season, inProgress, of, teams } = await getTeams();
  return (
    <Page id="teams">
      <header className="page-head">
        <div>
          <p className="meta">Teams</p>
          <h1 className="page-title">
            Best glue guy, every team <span className="page-title-dim">{season}{inProgress && " so far"}</span>
          </h1>
          <GlueLine />
        </div>
      </header>
      <ol className="teams">
        {teams.map(({ code, best }, i) => {
          const team = teamFor(code)!;
          return (
            <li key={code}>
              <Link href={`/team/${code}`} prefetch={false}>
                <TeamLogo code={code} size={52} eager={i < 8} />
                <span className="teams-who">
                  <span className="teams-name">
                    <span className="page-title-dim">{team.city}</span> {team.name}
                  </span>
                  <span className="teams-best">
                    {best ? (
                      <>
                        <b>{best.name}</b>{" "}
                        <span className="nowrap">
                          {ordinal(best.rank)} of {of}
                        </span>
                      </>
                    ) : (
                      "Nobody qualified yet"
                    )}
                  </span>
                </span>
                {best && (
                  <span className="teams-score">
                    <Face id={best.id} name={best.name} size={44} eager={i < 8} />
                    <span className={`recent-score ${tone(best.glue)}`}>{signed(best.glue)}</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </Page>
  );
}
