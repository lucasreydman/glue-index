import { getForm } from "@/lib/data";
import { signed, tone } from "@/lib/format";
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
        <span className={`num ${tone(form.avg)}`}>{signed(form.avg)}</span> average night score. Season scores are on a different scale
      </p>
      <FormStrip id={id} name={name} bars={form.bars} scale={formScale(form.bars)} />
    </section>
  );
}
