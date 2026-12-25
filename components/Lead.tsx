import Link from "next/link";
import { signed } from "@/lib/format";
import { type Scope, context, shareLink, where } from "@/lib/scope";
import type { Line } from "@/lib/types";
import { CountUp } from "./CountUp";
import { Ledger } from "./Ledger";
import { RowJump } from "./rowLink";
import { ShareButton } from "./ShareButton";
import { Strip, stripScale } from "./Strip";

type Props = { lines: Line[]; kind: "night" | "season"; runnersTitle: string; mean: number[]; scope: Scope };

/** The top of a board: the leader's full ledger beside the next nine. */
export function Lead({ lines, kind, runnersTitle, mean, scope }: Props) {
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
          <span className="runner-who">
            <Link href={`/player/${l.id}`}>{l.name}</Link>
            <span className="runner-team">{where(l)}</span>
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
        <header className="lead-head">
          <div>
            <p className="meta">Rank 1</p>
            <h2 className="lead-name">
              <Link href={`/player/${first.id}`}>
                <mark>{first.name}</mark>
              </Link>
            </h2>
            <p className="lead-context">{where(first)} · {context(first, kind)}</p>
          </div>
          <p className="lead-score">
            <span className="meta">GLUE</span>
            <span className={`figure ${first.glue < 0 ? "down" : ""}`}>
              <CountUp value={first.glue} />
            </span>
          </p>
        </header>
        <Ledger v={first.v} c={first.c} glue={first.glue} mean={mean} />
        <div className="actions">
          <ShareButton {...shareLink(scope, first)} />
        </div>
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
