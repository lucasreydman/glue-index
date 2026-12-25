import Link from "next/link";
import { lastName } from "@/lib/compare";
import { count, ordinal, signed } from "@/lib/format";
import type { CompareBoard } from "@/lib/compare";
import type { Line } from "@/lib/types";
import { Face, TeamLogo } from "./Face";

type Props = {
  side: "a" | "b";
  line?: Line;
  board: CompareBoard;
  /** Whether the address names somebody for this side. */
  asked: boolean;
  /** The name of whoever was asked for, when another season's board knows it. */
  name?: string;
  ahead: boolean;
  open: boolean;
  onChange: () => void;
};

export function CompareSide({ side, line, board, asked, name, ahead, open, onChange }: Props) {
  const change = (
    <button type="button" className="action" id={`change-${side}`} aria-expanded={open} onClick={onChange}>
      {line || asked ? "Change" : "Pick a player"}
      {line && <span className="sr-only"> {line.name}</span>}
    </button>
  );

  if (!line) {
    return (
      <div className="compare-side compare-blank">
        <span className="face compare-any" style={{ width: 72, height: 72 }} aria-hidden="true">
          ?
        </span>
        <p>
          {asked
            ? `${name ?? "This player"} is not on the ${board.season} board. It takes ${count(board.minMinutes)} minutes`
            : "Against who?"}
        </p>
        {change}
      </div>
    );
  }

  const last = lastName(line.name);
  const at = line.name.indexOf(last);
  const title = ahead ? <mark>{line.name.slice(at)}</mark> : line.name.slice(at);
  return (
    <div className="compare-side">
      <Face key={line.id} id={line.id} name={line.name} size={72} eager />
      <h2 className="compare-name">
        <Link href={`/player/${line.id}`}>
          <span>{line.name.slice(0, at)}</span>
          {title}
        </Link>
      </h2>
      <p className={`figure ${line.glue < 0 ? "down" : ""}`}>{signed(line.glue)}</p>
      <p className="compare-facts">
        <span>
          <TeamLogo code={line.team} size={16} eager /> {line.team} · {board.season}
        </span>
        <span>
          {ordinal(line.rank)} of {board.of}
        </span>
        <span>
          {line.gp} games, {count(line.min)} min
        </span>
      </p>
      {change}
    </div>
  );
}
