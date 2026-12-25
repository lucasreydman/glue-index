import type { CSSProperties, ReactNode } from "react";
import { Bust } from "./Face";
import { CountUp } from "./CountUp";

type Props = {
  id: string;
  name: string;
  team: string;
  /** Small line above the name. */
  kicker: ReactNode;
  /** The score, and a few words on what it covers. Left out for a player who never qualified. */
  glue?: number;
  note?: ReactNode;
  /** Wraps the name in its heading and link. */
  heading: (name: ReactNode) => ReactNode;
};

/** Room for the name on a phone before it reaches the face, in ems of the display type. */
const ROOM = 3.2;

/** First name on its own line, like a program cover. A long surname shrinks to stay on one line too. */
function NameLines({ name }: { name: string }) {
  const at = name.indexOf(" ");
  if (at < 0) return name;
  return (
    <>
      {name.slice(0, at)} <br />
      {name.slice(at + 1)}
    </>
  );
}

/** About how wide a line sets, in ems. Close enough to keep a name off the face. */
const width = (line: string) =>
  [...line].reduce((w, c) => w + (/[mwMW]/.test(c) ? 0.56 : /[a-z]/i.test(c) && !/[iljtfrI]/.test(c) ? 0.35 : 0.23), 0);

/** The share of full size at which the longest line fits. */
function fit(name: string): number {
  const [first, ...rest] = name.split(" ");
  const lines = [first, ...rest.join(" ").split("-")];
  return Math.max(0.6, ROOM / Math.max(...lines.map(width)));
}

/** A player's name and score beside a bust that stands on the rule below. */
export function Hero({ id, name, team, kicker, glue, note, heading }: Props) {
  return (
    <header className="hero" style={{ "--fit": fit(name).toFixed(2) } as CSSProperties}>
      <div className="hero-text">
        <p className="meta hero-kicker">{kicker}</p>
        {heading(<NameLines name={name} />)}
        {glue !== undefined && (
          <p className="hero-score">
            <span className={`figure ${glue < 0 ? "down" : ""}`}>
              <CountUp value={glue} />
            </span>
            {note && <span className="meta">{note}</span>}
          </p>
        )}
      </div>
      <Bust id={id} team={team} />
    </header>
  );
}
