// The picture of a comparison: both players, who is ahead, and the steps from one score to the other.
import { type Compared, bridge, lastName } from "./compare";
import { signed } from "./format";
import { COMPONENTS } from "./formula";
import { INK_2, LINE, Marked, OgBust, fitType, ink, render } from "./og";
import { ogFace } from "./og-face";

const TRACK = 560;
const STEPS = 3;

export async function compareCard(a: Compared, b: Compared, headline: string) {
  const faces = await Promise.all([ogFace(a.id), ogFace(b.id)]);
  const { main, gap } = bridge(a, b);
  const steps = main.slice(0, STEPS).map((s) => ({ label: COMPONENTS[s.i].label, gap: s.gap }));
  steps.push({ label: "Everything else", gap: gap - steps.reduce((t, s) => t + s.gap, 0) });
  const start = Math.round(a.glue * 100);
  const stands = steps.reduce((at, s) => [...at, at.at(-1)! + s.gap], [start]);
  const low = Math.min(...stands);
  const span = Math.max(1, Math.max(...stands) - low);
  const at = (x: number) => ((x - low) / span) * TRACK;

  const side = (l: Compared, n: number, ahead: boolean) => {
    const last = lastName(l.name);
    return (
      <div style={{ display: "flex", alignItems: "flex-end", width: 526 }}>
        <OgBust face={faces[n]} name={l.name} height={164} />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 16, paddingBottom: 6 }}>
          <span style={{ fontFamily: "Mono", fontSize: 22, color: INK_2 }}>{`${l.team} ${l.season}`}</span>
          <Marked size={fitType(last, 280, 64)} on={ahead}>
            {last}
          </Marked>
          <span style={{ fontFamily: "Display", fontSize: 76, lineHeight: 1, color: ink(l.glue) }}>{signed(l.glue)}</span>
        </div>
      </div>
    );
  };

  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, borderBottom: `4px solid ${INK_2}` }}>
        {side(a, 0, a.glue > b.glue)}
        {side(b, 1, b.glue > a.glue)}
      </div>
      <span style={{ margin: "14px 0 10px", fontSize: Math.min(34, Math.floor(1072 / (headline.length * 0.46))) }}>{headline}</span>
      <div style={{ display: "flex", flexDirection: "column", borderTop: `1px solid ${LINE}` }}>
        {steps.map((s, n) => (
          <div key={s.label} style={{ display: "flex", alignItems: "center", height: 47, borderBottom: `1px solid ${LINE}` }}>
            <span style={{ width: 370, fontSize: 30 }}>{s.label}</span>
            <div style={{ display: "flex", position: "relative", width: TRACK, height: 20 }}>
              <div
                style={{
                  position: "absolute",
                  left: at(Math.min(stands[n], stands[n + 1])),
                  width: Math.max(3, at(stands[n + 1]) - at(stands[n]), at(stands[n]) - at(stands[n + 1])),
                  height: 20,
                  background: ink(s.gap),
                }}
              />
            </div>
            <span style={{ marginLeft: "auto", fontFamily: "Mono", fontSize: 28, color: ink(s.gap) }}>
              {signed(s.gap / 100)}
            </span>
          </div>
        ))}
      </div>
    </div>,
  );
}
