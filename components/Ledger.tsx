import { COMPONENTS } from "@/lib/formula";
import { CREDIT_INDEXES, DEBIT_INDEXES, componentValue, signed } from "@/lib/format";

type Props = {
  v: number[];
  c: number[];
  glue: number;
  /** The averages the counts are measured against. With them the note can give a real example. */
  mean?: number[];
};

/** Why a zero can be red: one line for a reader who has not seen a ledger before. */
function note(v: number[], c: number[], mean?: number[]): string {
  const zeros = mean ? v.flatMap((x, i) => (x === 0 && mean[i] >= 0.1 ? [i] : [])) : [];
  const worst = zeros.filter((i) => c[i] < 0).sort((a, b) => c[a] - c[b])[0];
  const i = worst ?? zeros.sort((a, b) => c[b] - c[a])[0];
  if (mean && i !== undefined) {
    const color = c[i] < 0 ? "red" : "green";
    return `Every row is measured against the average. Here that is ${mean[i].toFixed(1)} ${COMPONENTS[i].label.toLowerCase()}, so a count of 0 shows ${color}.`;
  }
  return "Every row is measured against the average: too few of a credit shows red, and few of a debit shows green.";
}

/**
 * A player's score written out as a two-ink ledger: seven credits, seven debits,
 * each row showing the raw count and what it moved the score by.
 */
export function Ledger({ v, c, glue, mean }: Props) {
  const scale = Math.max(1, ...c.map(Math.abs));
  const sum = (indexes: number[]) => indexes.reduce((a, i) => a + c[i], 0);

  const group = (title: string, indexes: number[]) => (
    <div className="ledger-group" role="rowgroup">
      <div className="ledger-head" role="row">
        <span role="columnheader">{title}</span>
        <span role="columnheader" className="num">
          Count
        </span>
        <span role="columnheader" className="ledger-axis">
          Hurt · Helped
        </span>
        <span role="columnheader" className="num">
          {signed(sum(indexes))}
        </span>
      </div>
      {indexes.map((i) => {
        const value = c[i];
        const width = (Math.abs(value) / scale) * 50;
        return (
          <div className="ledger-row" role="row" key={COMPONENTS[i].key}>
            <span role="cell">{COMPONENTS[i].label}</span>
            <span role="cell" className="num ledger-count">
              {componentValue(i, v[i])}
            </span>
            <span role="cell" className="ledger-track">
              <i className={value < 0 ? "bar bar-down" : "bar bar-up"} style={{ width: `${width}%` }} />
            </span>
            <span role="cell" className={`num ${value < 0 ? "down" : "up"}`}>
              {signed(value)}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <p className="ledger-note">{note(v, c, mean)}</p>
      <div className="ledger" role="table" aria-label="Score breakdown">
        {group("Credits", CREDIT_INDEXES)}
        {group("Debits", DEBIT_INDEXES)}
        <div className="ledger-total" role="row">
          <span role="cell">GLUE</span>
          <span role="cell" className="num">
            {signed(glue)}
          </span>
        </div>
      </div>
    </>
  );
}
