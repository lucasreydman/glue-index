import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { CompareWith } from "@/components/CompareWith";
import { TeamLogo } from "@/components/Face";
import { BestNights, GameLog } from "@/components/GameLog";
import { GlueLine } from "@/components/GlueLine";
import { Hero } from "@/components/Hero";
import { Ledger } from "@/components/Ledger";
import { Page } from "@/components/Page";
import { PlayerForm } from "@/components/PlayerForm";
import { RankBar } from "@/components/RankBar";
import { ShareButton } from "@/components/ShareButton";
import { Strip, stripScale } from "@/components/Strip";
import { TeamLinks } from "@/components/TeamLink";
import { Verdict } from "@/components/Verdict";
import { getCareers, getIndex, getPlayer } from "@/lib/data";
import { COMPONENTS } from "@/lib/formula";
import { CREDIT_INDEXES, DEBIT_INDEXES, componentValue, count, mediumDate, money, ordinal, signed } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { scopeOf, shareLink } from "@/lib/scope";
import { nightCard } from "@/lib/scorecard";
import { oldTeamName, teamFor, teamName } from "@/lib/teams";
import type { PlayerSeason } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const index = await getIndex();
  return index.playerIds.map((id) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { name, seasons, games, latest, verdict } = await getPlayer(id);
  const last = latest ? games.at(-1)! : seasons.at(-1);
  const place =
    last && `${signed(last.glue)}, ${ordinal(last.rank)} of ${last.of} ${latest ? `on ${mediumDate(latest)}` : `in ${last.season}`}`;
  return pageMeta({
    title: place ? `${name} GLUE: ${place}` : `${name}: GLUE game log`,
    description: `${name}. ${verdict?.text ?? ""}`,
    path: `/player/${id}`,
    image: `/og/player/${id}`,
  });
}

const ORDER = [...CREDIT_INDEXES, ...DEBIT_INDEXES];
const CHART_HEIGHT = 200;
/** As many bars as app/globals.css fits across a phone. */
const PHONE_SEASONS = 10;

function SeasonChart({ seasons }: { seasons: PlayerSeason[] }) {
  const top = Math.max(0, ...seasons.map((s) => s.glue));
  const high = seasons.reduce((a, s) => (s.glue > a.glue ? s : a));
  // a season still being played is nobody's best yet
  const best = seasons.length > 1 && !high.inProgress ? high.season : null;
  const bottom = Math.max(0, ...seasons.map((s) => -s.glue));
  const span = top + bottom || 1;
  const upHeight = Math.round((top / span) * CHART_HEIGHT);
  const downHeight = CHART_HEIGHT - upHeight;

  return (
    <div className="chart-scroll">
      <ol className={`season-chart${seasons.length > 14 ? " chart-long" : ""}`} style={{ "--seasons": seasons.length } as CSSProperties}>
        {seasons.map((s) => {
          const size = Math.max(2, Math.round((Math.abs(s.glue) / span) * CHART_HEIGHT));
          const kind = `${s.glue < 0 ? "bar-down" : "bar-up"}${s.inProgress ? " bar-open" : ""}`;
          return (
            <li key={s.season} className={s.season === best ? "chart-best" : undefined}>
              <Link href={`/season/${s.season}`} title={`${s.season}: ${signed(s.glue)}, rank ${s.rank} of ${s.of}`}>
                <span className="chart-up" style={{ height: upHeight + 20 }}>
                  {s.glue >= 0 && (
                    <>
                      <span className="num chart-value">{signed(s.glue, 1)}</span>
                      <i className={`bar ${kind}`} style={{ height: size }} />
                    </>
                  )}
                </span>
                <span className="chart-down" style={{ height: downHeight + (bottom > 0 ? 20 : 0) }}>
                  {s.glue < 0 && (
                    <>
                      <i className={`bar ${kind}`} style={{ height: size }} />
                      <span className="num chart-value down">{signed(s.glue, 1)}</span>
                    </>
                  )}
                </span>
                <span className="num chart-label">
                  {s.season.slice(2)}
                  {s.season === best && <span>best</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default async function PlayerPage({ params }: Props) {
  const { id } = await params;
  const [player, careers] = await Promise.all([getPlayer(id), getCareers()]);
  const { career, seasons, games, verdict } = player;

  const current = seasons.find((s) => s.inProgress);
  const featured = seasons.at(-1);
  const night = player.latest ? await nightCard(player.latest, id) : null;
  const lead = night ? { ...night.line, of: night.scope.of } : featured;
  const scale = stripScale(seasons);
  const teams = [...new Set((seasons.length > 0 ? seasons : games).map((s) => s.team))];
  // the latest night knows about a trade before the season totals do
  const team = (current || night || !featured ? games.at(-1)?.team : undefined) ?? featured?.team ?? teams[0] ?? "";
  const club = teamFor(team);
  const scope = night?.scope ?? (featured && scopeOf.season(featured.season, featured.of, featured.inProgress));
  const shared = scope && lead
    ? shareLink(scope, lead).text
    : `${player.name}: ${verdict?.text ?? "GLUE game log"}`;

  return (
    <Page id={`player-${id}`}>
      <div className="player-head">
        <Hero
          id={id}
          name={player.name}
          team={team}
          kicker={
            <>
              <TeamLogo code={team} size={24} eager />
              {club ? (
                <Link className="team-all" href={`/team/${team}`}>
                  {teamName(club)}
                </Link>
              ) : (
                oldTeamName(team)
              )}
            </>
          }
          glue={lead?.glue}
          note={night ? "Night score" : featured && (current ? "Season score" : `${featured.season} score`)}
          heading={(name) => <h1 className="hero-name">{name}</h1>}
        />
        <div>
          {verdict && <Verdict text={verdict.text} />}
          {lead && verdict?.above != null && (
            <RankBar rank={lead.rank} of={lead.of} above={verdict.above} />
          )}
          <GlueLine />
          <div className="actions team-actions">
            <ShareButton path={`/player/${id}`} text={shared} />
          </div>
        </div>
      </div>

      {lead && (
        <section className="player-split">
          <div className="card lead-card">
            <h2 className="section-title">
              {night ? `${mediumDate(player.latest!)} ledger` : `${featured!.season} ledger${current ? ", in progress" : ""}`}
            </h2>
            <Ledger v={lead.v} c={lead.c} glue={lead.glue} />
          </div>
          {featured && (
            <div>
              <div className="card chart-card">
                <h2 className="section-title">GLUE by season</h2>
                {career && (
                  <p className="page-facts">
                    Career <span className="num">{signed(career.glue)}</span>, {ordinal(career.rank)} of{" "}
                    {count(careers.length)}
                  </p>
                )}
                {seasons.length > PHONE_SEASONS && <p className="meta only-phone">Swipe for earlier seasons</p>}
                <SeasonChart seasons={seasons} />
              </div>
              <CompareWith id={id} season={featured.season} similar={player.similar ?? []} />
            </div>
          )}
        </section>
      )}

      {seasons.length > 0 && (
        <section className="board-section">
          <h2 className="section-title">Season by season</h2>
          <p className="page-facts player-facts">
            <TeamLinks codes={teams} />
            {current?.salary && current.aav && (
              <span>
                {money(current.salary)} this season, {money(current.aav)} a year on his deal
              </span>
            )}
          </p>
          <div className="table-scroll">
            <table className="board board-seasons">
              <thead>
                <tr className="board-groups">
                  <td colSpan={7} />
                  <th scope="colgroup" colSpan={CREDIT_INDEXES.length} className="group group-credit">
                    Credits
                  </th>
                  <th scope="colgroup" colSpan={DEBIT_INDEXES.length} className="group group-debit">
                    Debits
                  </th>
                </tr>
                <tr>
                  <th scope="col" className="col-name">
                    Season
                  </th>
                  <th scope="col">Team</th>
                  <th scope="col" className="num">
                    GP
                  </th>
                  <th scope="col" className="num">
                    Min
                  </th>
                  <th scope="col" className="num">
                    GLUE
                  </th>
                  <th scope="col" className="num">
                    Rank
                  </th>
                  <th scope="col" className="col-strip">
                    <span className="sr-only">Hurt and helped</span>
                  </th>
                  {ORDER.map((i, n) => (
                    <th
                      key={i}
                      scope="col"
                      title={COMPONENTS[i].label}
                      className={n === 0 || n === CREDIT_INDEXES.length ? "num group-start" : "num"}
                    >
                      {COMPONENTS[i].short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...seasons].reverse().map((s) => (
                  <tr key={s.season}>
                    <th scope="row" className="col-name">
                      <Link href={`/season/${s.season}?p=${id}`} prefetch={false}>
                        {s.season}
                      </Link>
                    </th>
                    <td className="col-team">
                      <span className="with-logo">
                        <TeamLogo code={s.team} size={18} />
                        {s.team}
                      </span>
                    </td>
                    <td className="num">{s.gp}</td>
                    <td className="num">{count(s.min)}</td>
                    <td className={`num col-glue ${s.glue < 0 ? "down" : ""}`}>{signed(s.glue)}</td>
                    <td className="num">
                      {s.rank} of {s.of}
                    </td>
                    <td className="col-strip">
                      <Strip c={s.c} scale={scale} />
                    </td>
                    {ORDER.map((i, n) => (
                      <td
                        key={i}
                        className={`num ${s.v[i] === 0 ? "zero" : ""} ${
                          n === 0 || n === CREDIT_INDEXES.length ? "group-start" : ""
                        }`}
                      >
                        {componentValue(i, s.v[i])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <PlayerForm id={id} name={player.name} games={games} />

      {games.length > 0 && (
        <section className="game-split">
          <GameLog id={id} games={games} />
          <BestNights id={id} games={games} />
        </section>
      )}
    </Page>
  );
}
