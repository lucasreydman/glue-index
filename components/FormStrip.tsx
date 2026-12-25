import Link from "next/link";
import { mediumDate, signed } from "@/lib/format";
import type { FormBar } from "@/lib/form";

/** The highest and lowest night in a set of strips, zero always included. */
export function formScale(bars: FormBar[]): { top: number; bottom: number } {
  const scores = bars.map((b) => b.glue);
  return { top: Math.max(1, ...scores), bottom: Math.max(0, ...scores.map((s) => -s)) };
}

type Props = { id: string; name: string; bars: FormBar[]; scale: ReturnType<typeof formScale> };

/** Ten nights as ten bars, oldest first. Each opens that night with this player's ledger. */
export function FormStrip({ id, name, bars, scale }: Props) {
  const span = scale.top + scale.bottom;
  const pct = (x: number) => `${(x / span) * 100}%`;
  return (
    <ol className="form-strip" aria-label={`${name}, last ${bars.length} games, oldest first`}>
      {bars.map((b) => {
        const label = `${mediumDate(b.date)} ${b.home ? "vs" : "at"} ${b.opp}: ${signed(b.glue)}`;
        const height = `max(2px, ${pct(Math.abs(b.glue))})`;
        return (
          <li key={b.date}>
            <Link href={`/night/${b.date}?p=${id}`} prefetch={false} title={label} aria-label={label}>
              <span className="form-plot">
                <i className="form-zero" style={{ bottom: pct(scale.bottom) }} />
                <i
                  className={`form-bar ${b.glue < 0 ? "bar-down" : "bar-up"}`}
                  style={b.glue < 0 ? { top: pct(scale.top), height } : { bottom: pct(scale.bottom), height }}
                />
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
