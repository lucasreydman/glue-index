import Link from "next/link";
import type { Metadata } from "next";
import { signed } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { type Scorecard, cardShare } from "@/lib/scorecard";
import { lineVerdict } from "@/lib/verdict";
import { Face } from "./Face";
import { GlueLine } from "./GlueLine";
import { Ledger } from "./Ledger";
import { Page } from "./Page";
import { ShareButton } from "./ShareButton";

/** The page behind a shared score: who, how much, why, and the way to the full board. */
export function ScorecardView({ card }: { card: Scorecard }) {
  const { line, scope } = card;
  return (
    <Page id={`card-${scope.path}-${line.id}`}>
      <article className="card lead-card scorecard">
        <p className="meta">{card.title}</p>
        <header className="lead-head">
          <div className="scorecard-who">
            <Face id={line.id} name={line.name} size={72} eager />
            <div>
              <h1 className="lead-name">
                <Link href={`/player/${line.id}`}>{line.name}</Link>
              </h1>
              <p className="lead-context">{card.detail}</p>
            </div>
          </div>
          <p className="lead-score">
            <span className="meta">GLUE</span>
            <span className={`figure ${line.glue < 0 ? "down" : ""}`}>{signed(line.glue)}</span>
          </p>
        </header>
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
