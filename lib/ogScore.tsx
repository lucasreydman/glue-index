// One player's score as a tall card to send: who, how much, the box score, and what helped and hurt.
import { signed } from "./format";
import { INK, INK_2, LINE, Marked, OgBust, SentFrom, TALL, fitType, ink, render } from "./og";
import { ogFace } from "./og-face";
import type { Scorecard } from "./scorecard";
import { lineRows } from "./verdict";

export async function scoreCard({ line, kicker, detail, place }: Scorecard, sentFrom: string) {
  const face = await ogFace(line.id);
  const score = signed(line.glue);
  const rows = lineRows(line, 3);
  const scale = Math.max(...rows.map((r) => Math.abs(r.value)));
  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", height: 430, borderBottom: `4px solid ${INK}` }}>
        <div style={{ display: "flex", flexDirection: "column", paddingBottom: 20 }}>
          <span style={{ whiteSpace: "nowrap", fontFamily: "Mono", fontSize: 28, color: INK_2 }}>{kicker}</span>
          <span style={{ margin: "24px 0 12px", fontFamily: "Display", fontSize: fitType(score, 390, 190), lineHeight: 1, color: ink(line.glue) }}>
            {score}
          </span>
          <span style={{ fontSize: 34 }}>GLUE</span>
          <span style={{ fontSize: 34, color: INK_2 }}>{place}</span>
        </div>
        <OgBust face={face} name={line.name} height={390} />
      </div>
      <div style={{ display: "flex", marginTop: 24 }}>
        <Marked size={fitType(line.name, 940, 132)}>{line.name}</Marked>
      </div>
      <span style={{ margin: "12px 0 24px", fontSize: 40 }}>{detail}</span>
      <div style={{ display: "flex", flexDirection: "column", borderTop: `2px solid ${LINE}` }}>
        {rows.map((r) => (
          <div key={r.label} style={{ display: "flex", alignItems: "center", height: 98, borderBottom: `1px solid ${LINE}` }}>
            <span style={{ width: 500, fontSize: 40 }}>{r.label}</span>
            <div style={{ display: "flex", flex: 1 }}>
              <div style={{ width: `${(Math.abs(r.value) / scale) * 100}%`, height: 24, background: ink(r.value) }} />
            </div>
            <span style={{ width: 150, justifyContent: "flex-end", fontFamily: "Mono", fontSize: 36, color: ink(r.value) }}>
              {signed(r.value)}
            </span>
          </div>
        ))}
      </div>
      <SentFrom path={sentFrom} />
    </div>,
    TALL,
  );
}
