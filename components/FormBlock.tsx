import Link from "next/link";
import { dateRange, ordinal, signed, tone } from "@/lib/format";
import type { FormBoard } from "@/lib/form";
import { Face } from "./Face";
import { FormStrip, formScale } from "./FormStrip";

/** The ten best averages over the last ten games. What happened, with no claim about what comes next. */
export function FormBlock({ form }: { form: FormBoard }) {
  const scale = formScale(form.rows.flatMap((r) => r.bars));
  const { firsts } = form;
  return (
    <section className="form">
      <h2 className="section-title">Last 10 games</h2>
      <p className="form-note">
        Average score per night, {dateRange(form.from, form.through)}. Each bar opens that night. The full season is the
        better guide to what comes next
      </p>
      <ol className="form-list">
        {form.rows.map((r, n) => (
          <li key={r.id} className="form-row">
            <span className="num runner-rank">{n + 1}</span>
            <Face id={r.id} name={r.name} size={36} />
            <span className="runner-who">
              <Link href={`/player/${r.id}`} prefetch={false}>
                {r.name}
              </Link>
              <span className="runner-team">
                {r.team}
                {r.rank && ` · ${ordinal(r.rank)} this season`}
              </span>
            </span>
            <FormStrip id={r.id} name={r.name} bars={r.bars} scale={scale} />
            <span className={`num form-avg ${tone(r.avg)}`}>{signed(r.avg)}</span>
          </li>
        ))}
      </ol>
      <details className="form-more">
        <summary>
          <span className="when-shut">Show all {form.rows.length}</span>
          <span className="when-open">Show five</span>
        </summary>
      </details>
      {firsts && firsts.players.length <= 4 && (
        <p className="form-firsts">
          Most nights at #1 this season:{" "}
          {firsts.players.map((p, n) => (
            <span key={p.id}>
              {n > 0 && (n === firsts.players.length - 1 ? " and " : ", ")}
              <Link href={`/player/${p.id}`} prefetch={false}>
                {p.name}
              </Link>
            </span>
          ))}
          , {firsts.nights}
          {firsts.players.length > 1 && " each"}
        </p>
      )}
    </section>
  );
}
