import { getForm } from "@/lib/data";
import { signed } from "@/lib/format";
import { formOf } from "@/lib/form";
import type { PlayerGame } from "@/lib/types";
import { FormStrip, formScale } from "./FormStrip";

/** The last ten games of the season in progress, above the game log. */
export async function PlayerForm({ id, name, games }: { id: string; name: string; games: PlayerGame[] }) {
  const board = await getForm();
  const form = board && formOf(games, board.season);
  if (!form) return null;
  return (
    <section className="player-form">
      <h2 className="section-title">Last 10 games</h2>
      <p className="form-note">
        <span className="nowrap">
          <span className={`num ${form.avg < 0 ? "down" : "up"}`}>{signed(form.avg)}</span> a night,
        </span>{" "}
        <span className="nowrap">
          against {signed(form.season)} over all {form.games} this season
        </span>
      </p>
      <FormStrip id={id} name={name} bars={form.bars} scale={formScale(form.bars)} />
    </section>
  );
}
