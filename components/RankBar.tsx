import { ordinal } from "@/lib/format";

type Props = { rank: number; of: number; above: number };

/** Where a season sits among all qualified players. Better is to the right, as on every other bar. */
export function RankBar({ rank, of, above }: Props) {
  const at = (n: number) => `${((of - n) / Math.max(1, of - 1)) * 100}%`;
  // half way between the last player above zero and the first below it
  const zero = at(Math.min(of, Math.max(1, above + 0.5)));
  return (
    <div className="rank-bar" role="img" aria-label={`Rank ${rank} of ${of}. ${above} players score above zero`}>
      <div className="rank-track">
        <i className="rank-below" style={{ width: zero }} />
        <i className="rank-above" style={{ left: zero }} />
        <i className="rank-mark" style={{ left: at(rank) }} />
      </div>
      <div className="rank-labels">
        <span>{ordinal(of)}</span>
        <span className="rank-zero" style={{ left: zero }}>
          average
        </span>
        <span>1st</span>
      </div>
    </div>
  );
}
