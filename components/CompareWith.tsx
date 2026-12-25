import { Scale } from "lucide-react";
import Link from "next/link";
import { comparePath, pairPath } from "@/lib/compare";
import { signed } from "@/lib/format";
import type { PlayerFile } from "@/lib/types";
import { Face } from "./Face";

type Props = { id: string; season: string; similar: NonNullable<PlayerFile["similar"]> };

/** Ways into /compare from a player: the nearest profiles that season, or anyone. */
export function CompareWith({ id, season, similar }: Props) {
  return (
    <section className="compare-with">
      <h2 className="section-title">Compare with</h2>
      <p className="form-note">
        {similar.length > 0
          ? `Closest across the 14 columns in ${season}. Similar columns, not equal ability`
          : `No close match across the 14 columns in ${season}`}
      </p>
      <ul>
        {similar.map((p) => (
          <li key={p.id}>
            <Link className="compare-link" href={pairPath({ a: id, b: p.id, season, bseason: season })} prefetch={false}>
              <Face id={p.id} name={p.name} size={36} />
              <span>
                <b>{p.name}</b>
                <span className="runner-team">
                  {p.team} · <span className="num">{signed(p.glue)}</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
        <li>
          <Link className="compare-link" href={comparePath({ a: id, season })} prefetch={false}>
            <span className="face compare-any" aria-hidden="true">
              <Scale size={18} strokeWidth={1.5} />
            </span>
            <b>{similar.length > 0 ? "Anyone else" : "Pick a player"}</b>
          </Link>
        </li>
      </ul>
    </section>
  );
}
