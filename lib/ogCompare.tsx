// The picture of a comparison: both players, who is ahead, and the steps from one score to the other.
import { type Compared, bridge, lastName } from "./compare";
import { signed } from "./format";
import { COMPONENTS } from "./formula";
import { INK, INK_2, LINE, Marked, OgBust, SentFrom, TALL, fitType, ink, render } from "./og";
import { ogFace } from "./og-face";

/** A link preview, or the taller card to send when `sentFrom` names the page. */
export async function compareCard(a: Compared, b: Compared, headline: string, sentFrom?: string) {
  const tall = sentFrom !== undefined;
  const m = tall
    ? { side: 460, bust: 300, name: 84, score: 120, steps: 5, row: 66, label: 440, track: 345, text: 35 }
    : { side: 526, bust: 164, name: 64, score: 76, steps: 3, row: 47, label: 370, track: 560, text: 30 };
  const faces = await Promise.all([ogFace(a.id), ogFace(b.id)]);
  const { main, gap } = bridge(a, b);
  const steps = main.slice(0, m.steps).map((s) => ({ label: COMPONENTS[s.i].label, gap: s.gap }));
  steps.push({ label: "Everything else", gap: gap - steps.reduce((t, s) => t + s.gap, 0) });
  const start = Math.round(a.glue * 100);
  const stands = steps.reduce((at, s) => [...at, at.at(-1)! + s.gap], [start]);
  const low = Math.min(...stands);
  const span = Math.max(1, Math.max(...stands) - low);
  const at = (x: number) => ((x - low) / span) * m.track;

  const bust = (l: Compared, n: number) => <OgBust face={faces[n]} name={l.name} height={m.bust} />;
  const words = (l: Compared, ahead: boolean) => {
    const last = lastName(l.name);
    return (
      <div style={{ display: "flex", flexDirection: "column", width: tall ? m.side : 280, paddingBottom: 6 }}>
        <span style={{ fontFamily: "Mono", fontSize: tall ? 28 : 22, color: INK_2 }}>{`${l.team} ${l.season}`}</span>
        <Marked size={fitType(last, tall ? 440 : 280, m.name)} on={ahead}>
          {last}
        </Marked>
        <span style={{ fontFamily: "Display", fontSize: m.score, lineHeight: 1, color: ink(l.glue) }}>{signed(l.glue)}</span>
      </div>
    );
  };
  const sides = [a, b].map((l, n) => ({ l, n, ahead: l.glue > (n ? a : b).glue }));
  const line = { display: "flex", justifyContent: "space-between", alignItems: "flex-end" } as const;

  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ ...line, marginTop: tall ? 24 : 16, borderBottom: `4px solid ${INK}` }}>
        {sides.map(({ l, n, ahead }) => (
          <div key={n} style={{ display: "flex", alignItems: "flex-end", width: m.side }}>
            {bust(l, n)}
            {!tall && <div style={{ display: "flex", marginLeft: 16 }}>{words(l, ahead)}</div>}
          </div>
        ))}
      </div>
      {tall && <div style={{ ...line, marginTop: 20 }}>{sides.map(({ l, n, ahead }) => <div key={n} style={{ display: "flex" }}>{words(l, ahead)}</div>)}</div>}
      <span style={{ margin: tall ? "16px 0 20px" : "14px 0 10px", fontSize: tall ? 40 : Math.min(34, Math.floor(1072 / (headline.length * 0.46))) }}>
        {headline}
      </span>
      <div style={{ display: "flex", flexDirection: "column", borderTop: `1px solid ${LINE}` }}>
        {steps.map((s, n) => (
          <div key={s.label} style={{ display: "flex", alignItems: "center", height: m.row, borderBottom: `1px solid ${LINE}` }}>
            <span style={{ width: m.label, fontSize: m.text }}>{s.label}</span>
            <div style={{ display: "flex", position: "relative", width: m.track, height: 20 }}>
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
            <span style={{ marginLeft: "auto", fontFamily: "Mono", fontSize: m.text - 2, color: ink(s.gap) }}>
              {signed(s.gap / 100)}
            </span>
          </div>
        ))}
      </div>
      {tall && <SentFrom path={sentFrom} />}
    </div>,
    tall ? TALL : undefined,
  );
}
