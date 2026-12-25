import type { Metadata } from "next";
import Link from "next/link";
import { Face } from "@/components/Face";
import { Ledger } from "@/components/Ledger";
import { Page } from "@/components/Page";
import { getEvidence, getIndex, getLatestCompleteSeason } from "@/lib/data";
import { BASELINE_MIN_GAMES, COMPONENTS, STAR_USAGE, USAGE_INDEX, VERSION } from "@/lib/formula";
import { componentValue, count, mediumDate, monthLabel, signed } from "@/lib/format";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = pageMeta({
  title: "How GLUE works",
  description:
    "The formula behind GLUE (Gritty, Low-Usage, Errorless): seven credits, seven debits, their weights, a worked example and what is left out on purpose.",
  path: "/method",
});

const Z_SCORE = `<math display="block"><mrow>
  <msub><mi>z</mi><mrow><mi>p</mi><mo>,</mo><mi>i</mi></mrow></msub><mo>=</mo>
  <mfrac>
    <mrow><msub><mi>x</mi><mrow><mi>p</mi><mo>,</mo><mi>i</mi></mrow></msub><mo>−</mo><msub><mover><mi>x</mi><mo>¯</mo></mover><mi>i</mi></msub></mrow>
    <msub><mi>s</mi><mi>i</mi></msub>
  </mfrac>
</mrow></math>`;

const DEVIATION = `<math display="block"><mrow>
  <msub><mi>s</mi><mi>i</mi></msub><mo>=</mo>
  <msqrt><mrow>
    <mfrac><mn>1</mn><mrow><mi>n</mi><mo>−</mo><mn>1</mn></mrow></mfrac>
    <munderover><mo>∑</mo><mrow><mi>p</mi><mo>=</mo><mn>1</mn></mrow><mi>n</mi></munderover>
    <msup><mrow><mo>(</mo><msub><mi>x</mi><mrow><mi>p</mi><mo>,</mo><mi>i</mi></mrow></msub><mo>−</mo><msub><mover><mi>x</mi><mo>¯</mo></mover><mi>i</mi></msub><mo>)</mo></mrow><mn>2</mn></msup>
  </mrow></msqrt>
</mrow></math>`;

const GLUE = `<math display="block"><mrow>
  <msub><mi>GLUE</mi><mi>p</mi></msub><mo>=</mo>
  <munderover><mo>∑</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mn>14</mn></munderover>
  <msub><mi>w</mi><mi>i</mi></msub><mo>&#x2062;</mo><msub><mi>z</mi><mrow><mi>p</mi><mo>,</mo><mi>i</mi></mrow></msub>
</mrow></math>`;

const Equation = ({ mathml }: { mathml: string }) => (
  <div className="card equation" dangerouslySetInnerHTML={{ __html: mathml }} />
);

export default async function MethodPage() {
  const [board, index, evidence] = await Promise.all([getLatestCompleteSeason(), getIndex(), getEvidence()]);
  const leader = board.players[0];
  const sd = (key: string) => board.sd[COMPONENTS.findIndex((c) => c.key === key)];
  const most = (key: string) => {
    const i = COMPONENTS.findIndex((c) => c.key === key);
    return Math.max(...board.players.map((p) => p.v[i]));
  };
  const weight = (key: string) => Math.abs(COMPONENTS.find((c) => c.key === key)!.weight);

  // Free throws: one make earns w/s, one miss costs w/s. The break-even percentage
  // is where a trip to the line is worth exactly nothing.
  const make = weight("ftm") / sd("ftm");
  const miss = weight("mft") / sd("mft");
  const breakEven = (miss / (make + miss)) * 100;

  // The example in the opening: what helped the leader most, and what held him back most.
  const order = leader.c.map((_, i) => i).sort((a, b) => leader.c[b] - leader.c[a]);
  const row = (i: number) => {
    const unit = i === USAGE_INDEX ? "%" : "";
    return {
      name: COMPONENTS[i].label.toLowerCase(),
      had: componentValue(i, leader.v[i]) + unit,
      average: board.mean[i].toFixed(i === USAGE_INDEX ? 1 : 0) + unit,
      moved: signed(leader.c[i]),
    };
  };
  const [first, second, worst] = [order[0], order[1], order[order.length - 1]].map(row);

  const { oddEven, yearToYear, nightsAgree, winning, shaken, ranges, measured, award } = evidence;
  const [one, ten, twenty] = nightsAgree.r;
  const ranked = award.flatMap((a) => (a.rank === null ? [] : [a.rank])).sort((a, b) => a - b);
  const high = ranked.filter((x) => x <= 25);
  const low = ranked.slice(high.length);
  const percent = (x: number) => `${(100 * x).toFixed(1)}%`;

  return (
    <Page id="method">
      <header className="page-head">
        <div>
          <p className="meta">Method, version {VERSION}</p>
          <h1 className="page-title">How GLUE works</h1>
          <p className="page-sub">
            GLUE measures the player who wins possessions and avoids mistakes without needing the ball. Every
            number in it comes from play-by-play events
          </p>
        </div>
      </header>

      <div className="prose">
        <p className="acronym" aria-label="GLUE stands for Gritty, Low-Usage, Errorless">
          <span>
            <b>G</b>ritty
          </span>
          <span>
            <b>L</b>ow-<b>U</b>sage
          </span>
          <span>
            <b>E</b>rrorless
          </span>
        </p>

        <h2>In one minute</h2>
        <p>
          Count fourteen kinds of play. Seven help a team without needing the ball, and seven cost it. Compare each count
          with the average player, weight it by how much it matters, and add the fourteen results together. That sum is
          the score.
        </p>
        <p>
          <Link href={`/player/${leader.id}`}>{leader.name}</Link> led {board.season} at {signed(leader.glue)}. What
          helped most was {first.name}: {first.had}, where the average was {first.average}, worth{" "}
          <span className="nowrap">{first.moved}</span>. Next came {second.name}: {second.had} against {second.average},
          worth <span className="nowrap">{second.moved}</span>. What hurt most was {worst.name}: {worst.had} against{" "}
          {worst.average}, worth <span className="nowrap">{worst.moved}</span>.
        </p>
        <p>
          Zero is the average qualified player, not break-even. A positive score means a player did better than average
          across these fourteen columns, and staying out of the debits counts as much as piling up credits. It does not
          mean he is a better player than someone with a negative score. Most franchise players score below zero,
          because carrying an offense costs usage and turnovers by definition.
        </p>
        <ul className="contents" aria-label="On this page">
          <li>
            <a href="#example">The full example</a>
          </li>
          <li>
            <a href="#evidence">Does it hold up?</a>
          </li>
          <li>
            <a href="#mathematics">The mathematics</a>
          </li>
          <li>
            <a href="#weights">Weights</a>
          </li>
          <li>
            <a href="#pools">Who is compared</a>
          </li>
          <li>
            <a href="#left-out">Left out</a>
          </li>
          <li>
            <a href="#data">Data</a>
          </li>
        </ul>

        <h2 id="example">The full example</h2>
        <p>
          Each row is one of {leader.name}&rsquo;s fourteen components in {board.season}: the raw count, then what it did
          to the score. The rows add up to {signed(leader.glue)}, give or take a hundredth or two of rounding.
        </p>
      </div>
      <div className="card lead-card method-example">
        <Ledger v={leader.v} c={leader.c} glue={leader.glue} />
      </div>

      <div className="prose">
        <h2 id="evidence">Does it hold up?</h2>
        <p>
          These checks are computed from the same data as the boards, through {mediumDate(evidence.asOf)}. An r of 1 is
          perfect agreement and 0 is none.
        </p>
        <ul>
          <li>
            <strong>A season score repeats.</strong> Score {oddEven.season} once from every player&rsquo;s odd games and
            once from the even ones, and the two lists agree at r = {oddEven.r.toFixed(2)} ({oddEven.players} players).
            Half of the players still sit {oddEven.moved} or more places apart, so read close ranks as close, not as an
            order. From one season to the next it is r = {yearToYear.r.toFixed(2)} ({count(yearToYear.pairs)} pairs of
            seasons, {yearToYear.from} to {yearToYear.to}).
          </li>
          <li>
            <strong>One night proves little.</strong> It says who helped that night. Two single nights by the same player
            agree at only r = {one.r.toFixed(2)}. Averages of {ten.nights} nights agree at {ten.r.toFixed(2)}, and of{" "}
            {twenty.nights} at {twenty.r.toFixed(2)} ({nightsAgree.players} players, {nightsAgree.season}).
          </li>
          <li>
            <strong>The side with more GLUE won {percent(winning.share)} of games.</strong> That is{" "}
            {count(winning.games)} games, {mediumDate(winning.from)} to {mediumDate(winning.to)}. It is a link and not
            proof: threes and free throws feed both the score and the scoreboard, and only players with 15 minutes are
            counted.
          </li>
          <li>
            <strong>The rankings do not hang on exact weights.</strong> Moving every weight at random by up to 20% keeps{" "}
            {shaken.kept.toFixed(1)} of the same top {shaken.top} players on average ({count(shaken.runs)} runs,{" "}
            {shaken.season}).
          </li>
          {ranges.shown ? (
            <li>
              <strong>Some ranks are too close to call.</strong> Where every night is stored, each player&rsquo;s games
              are drawn again at random and the league is rescored, and the middle 80% of the ranks is the range. In a
              test on halves of {ranges.season} it covered {percent(ranges.coverage)}, once the luck in both halves was
              allowed for. It covers game-to-game luck only, not role changes or whether the weights are right, and it is
              not a forecast.
            </li>
          ) : (
            <li>
              <strong>There are no rank ranges here, because they missed their test.</strong> The idea was to redraw each
              player&rsquo;s games at random and print the ranks that came up. Built from one half of {ranges.season},
              the ranges had to hold {ranges.bar[0] * 100}% to {ranges.bar[1] * 100}% of ranks in the other half, once that
              half&rsquo;s own luck was allowed for. They held {percent(ranges.coverage)} over {ranges.splits} random splits, and {percent(ranges.calendarCoverage)}{" "}
              when the season was cut in the middle ({ranges.players} players, measured {mediumDate(ranges.measured)}).
            </li>
          )}
        </ul>

        <h3>Against the NBA Hustle Award</h3>
        <p>
          The league has given this award since {award.at(-1)?.season}. GLUE had {high.length} of the {award.length}{" "}
          winners in its top 25
          {low.length > 0 && (
            <>
              {" "}
              and {low.length} at {low[0]} or lower
            </>
          )}
          . The award also draws on tracking stats that GLUE does not have, such as deflections and screen assists.
          Each season links to NBA.com, where the winner was checked.
        </p>
      </div>
      <div className="method-table table-scroll award-table">
        <table className="board">
          <thead>
            <tr>
              <th scope="col" className="col-name">
                Winner
              </th>
              <th scope="col">Season</th>
              <th scope="col" className="num nowrap">
                GLUE rank
              </th>
              <th scope="col" className="num">
                GLUE
              </th>
            </tr>
          </thead>
          <tbody>
            {award.map((a) => (
              <tr key={a.season}>
                <th scope="row" className="col-name">
                  <span className="who">
                    <Face id={a.id} name={a.name} size={28} />
                    {a.rank === null ? a.name : <Link href={`/player/${a.id}`}>{a.name}</Link>}
                  </span>
                </th>
                <td className="nowrap">
                  <a href={a.source}>{a.season}</a>
                </td>
                <td className="num nowrap">
                  {a.of === null ? "Season not scored" : a.rank === null ? "Too few minutes" : `${a.rank} of ${a.of}`}
                </td>
                <td className={`num nowrap ${a.glue === null ? "" : a.glue < 0 ? "down" : "up"}`}>
                  {a.glue === null ? "" : signed(a.glue)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="prose">
        <h2>The name is the formula</h2>
        <p>
          The three words are the three parts of the calculation. <strong>Gritty</strong> is seven kinds of event that
          win a possession or points without a play being called for you. <strong>Low-usage</strong> is a penalty on
          the share of possessions a player finishes while on the floor. <strong>Errorless</strong> is six kinds of
          event that hand possessions or points back, each one a deduction. A high GLUE score means a player was all
          three at once.
        </p>
        <h2 id="mathematics">The mathematics</h2>
        <h3>1. Standardize each component</h3>
        <p>
          For every component <em>i</em>, take each player&rsquo;s raw value <em>x</em> and express it as a z-score:
          how many standard deviations it sits above or below the mean of the comparison pool.
        </p>
        <Equation mathml={Z_SCORE} />
        <p>
          The deviation is the sample standard deviation over the <em>n</em> players, or player-games, in the pool.
        </p>
        <Equation mathml={DEVIATION} />
        <p>
          Standardizing puts counts with very different sizes on one scale. In {board.season} the most
          steals by a qualified player was {most("stl")} and the most offensive fouls drawn was {most("ofd")}. As
          z-scores both are simply &ldquo;far above average&rdquo;.
        </p>

        <h3>2. Weight and sum</h3>
        <p>Multiply each z-score by its weight and add the fourteen results. Credits carry positive weights, debits negative.</p>
        <Equation mathml={GLUE} />
        <p>
          Every count is a raw total, not a per-minute rate. More minutes mean more chances at the credits and at the
          debits, and in practice the two cancel: season scores barely track minutes at all (r between{" "}
          {signed(evidence.minutes.low)} and {signed(evidence.minutes.high)} in each of {evidence.minutes.seasons}{" "}
          finished seasons). Usage is the one rate, and
          it is what stops high-minute stars from winning on volume.
        </p>
      </div>

      <div className="prose">
        <h2 id="weights">Components and weights</h2>
        <p>
          Weights descend by impact. Taking the ball, giving it away live and usage sit at 1.0 to 1.1. Other events
          that win a possession, and fouls that gift free throws, sit at 0.8 to 0.9. Skill signals and carelessness
          taxes run from 0.3 to 0.7. The last column is what one
          event was worth in {board.season}: the weight divided by that season&rsquo;s standard deviation.
        </p>
      </div>
      <div className="method-table table-scroll">
        <table className="board">
          <thead>
            <tr>
              <th scope="col" className="col-name">
                Component
              </th>
              <th scope="col" className="num nowrap">
                Weight
              </th>
              <th scope="col">Why it counts</th>
              <th scope="col">pbpstats field</th>
              <th scope="col" className="num nowrap">
                GLUE per event
              </th>
            </tr>
          </thead>
          <tbody>
            {COMPONENTS.map((c, i) => (
              <tr key={c.key}>
                <th scope="row" className="col-name nowrap">
                  {c.label}
                </th>
                <td className={`num nowrap ${c.side === "credit" ? "up" : "down"}`}>{signed(c.weight, 1)}</td>
                <td className="col-team">{c.why}</td>
                <td>
                  <code>{c.source}</code>
                </td>
                <td className="num nowrap">
                  {signed(c.weight / board.sd[i], 3)}
                  {i === USAGE_INDEX ? " per point" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="prose">
        <h2 id="pools">Who is compared with whom</h2>
        <h3>Seasons</h3>
        <p>
          The pool is every player with at least 1,000 minutes in that regular season. During a season, and in
          shortened seasons, the bar scales with games played: 1,000 × team games ÷ 82. {board.season} had{" "}
          {board.players.length} qualified players.
        </p>
        <h3>Single games</h3>
        <p>
          A player needs 15 minutes in the game. He is not compared with the other players on that night&rsquo;s
          slate, because a two-game night would make an ordinary line look historic. He is compared with every
          qualified player-game of the season to date, that night included. In the first weeks of a season that pool
          is thin, so it is topped up with the nearest games outside it until it holds{" "}
          {count(BASELINE_MIN_GAMES)} player-games. The pool used is printed below the board on every night.
        </p>
        {index.scale && (
          <p>
            Across the {count(index.scale.games)} player-games scored since {monthLabel(index.scale.from.slice(0, 7))},
            the middle score is {signed(index.scale.median)}. One in ten reaches {signed(index.scale.p90)} and one in
            a hundred {signed(index.scale.p99)}. The usual nightly winner is around {signed(index.scale.medianWinner)}.
          </p>
        )}
        <p>
          Once that pool is full, a night is scored against the season as it stood, so later games never change it. The
          only edits are the league&rsquo;s own stat corrections in the first day or two.
        </p>
        <h3>Careers</h3>
        <p>
          Career GLUE is the sum of a player&rsquo;s completed, qualified season scores. Since zero is an average
          season, the total works like a running balance: years above average add to it and years below draw it down.
          Play-by-play did not record who drew offensive and loose ball fouls before {index.careerSeasons.first}, so
          careers start there. Seasons before that are missing two of the fourteen columns and are not scored.
        </p>

        <h2>Stars and value</h2>
        <p>Every season board has two extra views. Neither changes a score. They only change who is on the list.</p>
        <h3>Gluiest stars</h3>
        <p>
          The players at {STAR_USAGE}% usage or more, ranked by GLUE. Usage is tied for the heaviest debit in the formula, so
          these players start a long way behind. A star who still scores above zero is doing the small things on top
          of carrying an offense, and there are only a handful each year: {evidence.stars.fewest} to{" "}
          {evidence.stars.most} a season, or {evidence.stars.above} of {evidence.stars.count} star seasons in the{" "}
          {evidence.stars.seasons} finished seasons scored.
        </p>
        <h3>Value</h3>
        <p>
          GLUE divided by this season&rsquo;s salary in millions, for players with a positive score. Players below
          zero are left out, because a ratio of a negative score to a salary does not rank anything sensibly. Salary
          and average annual value come from Basketball Reference&rsquo;s contracts table. It lists current deals
          only, so the value view exists for the current season and not for past ones. Two-way players have no
          listed salary and are left out.
        </p>

        <h2>Calibration</h2>
        <p>The weights were audited against a correlation matrix, per-event values and the ±20% test described{" "}
          <a href="#evidence">above</a>.</p>
        <ul>
          <li>
            <strong>Free throws break even at {breakEven.toFixed(1)}%.</strong> One make was worth {signed(make, 3)} in{" "}
            {board.season} and one miss {signed(-miss, 3)}. A trip to the line pays off for anyone shooting above{" "}
            {breakEven.toFixed(1)}%. The {evidence.freeThrows.players} qualified players shot{" "}
            {evidence.freeThrows.average.toFixed(1)}% between them. An earlier weighting put the line higher, which
            punished average shooters for drawing contact.
          </li>
          <li>
            <strong>Loose ball fouls drawn is trimmed to 0.4.</strong> It correlates with offensive rebounds at r ={" "}
            {evidence.looseBall.r.toFixed(2)} ({evidence.looseBall.players} players, {evidence.looseBall.season}), since both come from the same scrums. At full weight it paid rim-running bigs twice.
          </li>
        </ul>

        <h2 id="left-out">Left out on purpose</h2>
        <ul>
          <li className="cut">
            <strong>Raw blocks.</strong> Only recovered blocks count. A block sent into the stands returns the ball to
            the offense.
          </li>
          <li className="cut">
            <strong>Dead-ball turnovers.</strong> Only live-ball turnovers are penalized. Offensive fouls, the costliest
            dead-ball kind, have their own column.
          </li>
          <li className="cut">
            <strong>Second chance points.</strong> They correlate with offensive rebounds at r ={" "}
            {measured.secondChance.toFixed(2)} and reward finishing, which let stars back in ({measured.players} players,{" "}
            {measured.season}, measured {mediumDate(measured.on)}).
          </li>
          <li className="cut">
            <strong>Charges.</strong> pbpstats counts charges drawn and charges committed in separate columns of their
            own, and those are not in GLUE at present. Only its offensive foul columns are. In {measured.season} the{" "}
            {measured.players} qualified players drew {count(measured.chargesDrawn)} charges on top of{" "}
            {count(measured.offensiveDrawn)} offensive fouls, and committed {count(measured.charges)} on top of{" "}
            {count(measured.offensive)} (measured {mediumDate(measured.on)}).
          </li>
          <li className="cut">
            <strong>Minutes as a penalty.</strong> It punishes the players coaches trust most. Usage does that job.
          </li>
          <li className="cut">
            <strong>Scoring and playmaking volume.</strong> Other metrics cover them well.
          </li>
          <li className="cut">
            <strong>Defensive goaltends and travels.</strong> Too rare to carry signal.
          </li>
          <li className="cut">
            <strong>Screen assists and deflections.</strong> Not yet. They live only in the NBA&rsquo;s hustle
            tracking, which cannot be pulled automatically.
          </li>
        </ul>

        <h2 id="data">Data</h2>
        <p>
          Every number comes from <a href="https://www.pbpstats.com">pbpstats.com</a>, which derives it from NBA
          play-by-play. Regular season only. A daily job pulls the latest night, re-pulls the one before it to
          catch stat corrections, and rebuilds this site.
        </p>
        <p>
          Each board is also published as JSON, for example <a href="/data/latest.json">/data/latest.json</a>,{" "}
          <code>/data/glue-{index.latest}.json</code> and <code>/data/season-{board.season}.json</code>.
        </p>
        <p>
          Older seasons log offensive fouls and charges less consistently than recent ones. Scores are standardized
          within each season, so comparisons inside a season hold, but treat small gaps between eras with care.
        </p>
      </div>
    </Page>
  );
}
