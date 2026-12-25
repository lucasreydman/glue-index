// The preview image for /compare: one real pair, and the steps from one score to the other.
import { type Compared, bridge, lastName } from "./compare";
import { signed } from "./format";
import { COMPONENTS } from "./formula";
import { INK_2, LINE, MARK, ink, render } from "./og";

const STEPS = 4;
const TRACK = 560;

export function compareCard(a: Compared, b: Compared) {
  const { main, gap } = bridge(a, b);
  const steps = main.slice(0, STEPS).map((s) => ({ label: COMPONENTS[s.i].label, gap: s.gap }));
  steps.push({ label: "Everything else", gap: gap - steps.reduce((t, s) => t + s.gap, 0) });
  const start = Math.round(a.glue * 100);
  const stands = steps.reduce((at, s) => [...at, at.at(-1)! + s.gap], [start]);
  const low = Math.min(...stands);
  const span = Math.max(1, Math.max(...stands) - low);
  const at = (x: number) => ((x - low) / span) * TRACK;

  const side = (l: Compared, ahead: boolean) => (
    <div style={{ display: "flex", alignItems: "center" }}>
      <div style={{ display: "flex", position: "relative", marginRight: 20 }}>
        {ahead && (
          <div style={{ position: "absolute", left: -6, right: -6, top: 46, height: 28, background: MARK }} />
        )}
        <span style={{ fontFamily: "Display", fontSize: 80, lineHeight: 1 }}>{lastName(l.name)}</span>
      </div>
      <span style={{ fontFamily: "Display", fontSize: 80, lineHeight: 1, color: ink(l.glue) }}>{signed(l.glue)}</span>
    </div>
  );

  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <span style={{ marginTop: 24, fontSize: 32, color: INK_2 }}>Compare any two players. See where the gap comes from</span>
      <div style={{ display: "flex", justifyContent: "space-between", margin: "20px 0 16px" }}>
        {side(a, a.glue > b.glue)}
        {side(b, b.glue > a.glue)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", borderTop: `2px solid ${LINE}` }}>
        {steps.map((s, n) => (
          <div key={s.label} style={{ display: "flex", alignItems: "center", height: 58, borderBottom: `1px solid ${LINE}` }}>
            <span style={{ width: 370, fontSize: 32 }}>{s.label}</span>
            <div style={{ display: "flex", position: "relative", width: TRACK, height: 22 }}>
              <div
                style={{
                  position: "absolute",
                  left: at(Math.min(stands[n], stands[n + 1])),
                  width: Math.max(3, at(stands[n + 1]) - at(stands[n]), at(stands[n]) - at(stands[n + 1])),
                  height: 22,
                  background: ink(s.gap),
                }}
              />
            </div>
            <span style={{ marginLeft: "auto", fontFamily: "Mono", fontSize: 30, color: ink(s.gap) }}>
              {signed(s.gap / 100)}
            </span>
          </div>
        ))}
      </div>
    </div>,
  );
}
