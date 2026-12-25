import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { signed, tone } from "@/lib/format";
import { type Scope, context, shareLink, where } from "@/lib/scope";
import type { Line } from "@/lib/types";
import { lineRows } from "@/lib/verdict";
import { Face, TeamLogo } from "./Face";
import { Hero } from "./Hero";
import { Ledger } from "./Ledger";
import { RowJump } from "./rowLink";
import { ShareButton } from "./ShareButton";
import { Strip, stripScale } from "./Strip";

type Props = {
  lines: Line[];
  kind: "night" | "season";
  runnersTitle: string;
  /** The board the leader's score can be shared from. */
  scope?: Scope;
  /** What the leader did, in words. */
  verdict?: ReactNode;
};

/** The top of a board: the leader's full ledger beside the next nine. On a phone the ledger is behind a button. */
export function Lead({ lines, kind, runnersTitle, scope, verdict }: Props) {
  const [first, ...rest] = lines;
  if (!first) return null;
  const runners = rest.slice(0, 9);
  const last = lines.length > 13 ? lines.slice(-3) : [];
  const scale = stripScale([...lines.slice(0, 10), ...last]);

  const list = (items: Line[]) => (
    <ol className="runner-list">
      {items.map((l) => (
        <li key={l.id} className="runner">
          <span className="num runner-rank">{l.rank}</span>
          <Face id={l.id} name={l.name} size={40} />
          <span className="runner-who">
            <Link href={`/player/${l.id}`}>{l.name}</Link>
            <span className="runner-team with-logo">
              <TeamLogo code={l.team} size={16} />
              {where(l)}
            </span>
          </span>
          <Strip c={l.c} scale={scale} />
          <RowJump id={l.id} className={`num runner-score ${l.glue < 0 ? "down" : ""}`}>
            <span className="sr-only">Ledger for {l.name}, </span>
            {signed(l.glue)}
          </RowJump>
        </li>
      ))}
    </ol>
  );

  return (
    <section className="lead">
      <article className="card lead-card">
        <Hero
          id={first.id}
          name={first.name}
          team={first.team}
          kicker="Rank 1 by GLUE"
          glue={first.glue}
          heading={(name) => (
            <h2 className="hero-name">
              <Link href={`/player/${first.id}`}>
                <mark>{name}</mark>
              </Link>
            </h2>
          )}
        />
        <p className="lead-context with-logo">
          <TeamLogo code={first.team} size={20} eager />
          <span>
            {where(first)} · {context(first, kind)}
          </span>
        </p>
        {verdict ?? (
          <ul className="lead-reasons only-phone">
            {lineRows(first, 2).map((r) => (
              <li key={r.label}>
                {r.label} <span className={`num ${tone(r.value)}`}>{signed(r.value)}</span>
              </li>
            ))}
          </ul>
        )}
        {/* app/globals.css hides the ledger while this is shut, and only on a phone */}
        <details className="lead-more" suppressHydrationWarning>
          <summary className="action">
            Full ledger
            <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
          </summary>
        </details>
        {/* A link to the leader opens his ledger while the page is still being read in, so nothing moves afterwards. */}
        <script
          type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `if(new URLSearchParams(location.search).get("p")==="${first.id}")document.currentScript.previousElementSibling.open=true`,
          }}
        />
        <Ledger v={first.v} c={first.c} glue={first.glue} />
        {scope && (
          <div className="actions">
            <ShareButton {...shareLink(scope, first)} />
          </div>
        )}
      </article>

      <div className="runners">
        <div>
          <h2 className="section-title">{runnersTitle}</h2>
          {list(runners)}
        </div>
        {last.length > 0 && (
          <div>
            <h2 className="section-title">Bottom three</h2>
            {list(last)}
          </div>
        )}
      </div>
    </section>
  );
}
