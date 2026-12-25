import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { type Scorecard, cardShare } from "@/lib/scorecard";
import { lineVerdict } from "@/lib/verdict";
import { TeamLogo } from "./Face";
import { GlueLine } from "./GlueLine";
import { Hero } from "./Hero";
import { Ledger } from "./Ledger";
import { Page } from "./Page";
import { ShareButton } from "./ShareButton";

/** The page behind a shared score: who, how much, why, and the way to the full board. */
export function ScorecardView({ card }: { card: Scorecard }) {
  const { line, scope } = card;
  return (
    <Page id={`card-${scope.path}-${line.id}`}>
      <article className="card lead-card scorecard">
        <Hero
          id={line.id}
          name={line.name}
          team={line.team}
          kicker={`GLUE · ${card.kicker}`}
          glue={line.glue}
          heading={(name) => (
            <h1 className="hero-name">
              <Link href={`/player/${line.id}`}>
                <mark>{name}</mark>
              </Link>
            </h1>
          )}
        />
        <p className="lead-context with-logo">
          <TeamLogo code={line.team} size={20} eager />
          <span>{card.detail}</span>
        </p>
        <p className="verdict">
          {card.place}. {lineVerdict(line)}
        </p>
        <GlueLine />
        <Ledger v={line.v} c={line.c} glue={line.glue} mean={card.mean} />
        <div className="actions">
          <ShareButton {...cardShare(card)} />
          <Link className="action" href={`${scope.path}?p=${line.id}`}>
            See everyone
          </Link>
        </div>
      </article>
    </Page>
  );
}

/** The board is the page search engines should list, so that is the canonical address. */
export function scorecardMeta(card: Scorecard): Metadata {
  return pageMeta({
    title: card.heading,
    description: `${card.place}. ${lineVerdict(card.line)}`,
    path: card.scope.path,
    image: `/og${card.scope.path}/${card.line.id}`,
  });
}
