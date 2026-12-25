// The picture of a ranked list, as a link preview and as a taller card to send.
import { signed } from "./format";
import type { RankedList } from "./lists";
import { INK_2, LINE, Marked, SentFrom, TALL, fitType, initials, ink, render } from "./og";
import { ogFace } from "./og-face";

/** Ten rows: two columns side by side, or one long one when `sentFrom` names the page the card is sent from. */
export async function listCard({ title, kicker, parts, foot }: RankedList, sentFrom?: string) {
  const tall = sentFrom !== undefined;
  const all = parts.flatMap((p) => p.rows);
  const faces = new Map(await Promise.all(all.map(async (r) => [r.id, await ogFace(r.id, "260x190")] as const)));
  const scale = Math.max(...all.map((r) => Math.abs(r.glue)));
  const headed = parts.some((p) => p.heading);
  // one part of ten is two columns of five on the wide card
  const columns = !tall && parts.length === 1 ? [{ rows: all.slice(0, 5) }, { rows: all.slice(5) }] : parts;
  const m = tall
    ? { row: headed ? 80 : 86, face: 70, name: 40, score: 40, rank: 64, end: 160 }
    : { row: headed ? 58 : 64, face: 52, name: 29, score: 28, rank: 46, end: 112 };

  const row = (r: (typeof all)[number]) => {
    const face = faces.get(r.id);
    const wide = Math.round((m.face * 26) / 19);
    return (
      <div key={r.id} style={{ display: "flex", alignItems: "center", height: m.row, borderBottom: `1px solid ${LINE}` }}>
        <span style={{ width: m.rank, fontFamily: "Mono", fontSize: m.score * 0.8, color: INK_2 }}>{String(r.rank)}</span>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: m.face,
            height: m.face,
            borderRadius: m.face / 2,
            overflow: "hidden",
            background: LINE,
            fontFamily: "Display",
            fontSize: m.face * 0.45,
            color: INK_2,
          }}
        >
          {face ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={face} alt="" width={wide} height={m.face} />
          ) : (
            initials(r.name)
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 14 }}>
          <span style={{ fontSize: Math.min(m.name, Math.floor((tall ? 630 : 300) / (r.name.length * 0.5))), lineHeight: 1.15, whiteSpace: "nowrap" }}>
            {r.name}
          </span>
          <div
            style={{ marginTop: 4, width: `${Math.max(1, (Math.abs(r.glue) / scale) * 100)}%`, height: tall ? 12 : 8, background: ink(r.glue) }}
          />
        </div>
        <span style={{ width: m.end, justifyContent: "flex-end", fontFamily: "Mono", fontSize: m.score, color: ink(r.glue) }}>
          {signed(r.glue)}
        </span>
      </div>
    );
  };

  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ display: "flex", flexDirection: tall ? "column" : "row", alignItems: tall ? "flex-start" : "center", justifyContent: "space-between", margin: tall ? "20px 0 12px" : "14px 0 8px" }}>
        <Marked size={fitType(title, tall ? 940 : 720, tall ? 104 : 72)}>{title}</Marked>
        <span style={{ marginTop: tall ? 10 : 0, fontFamily: "Mono", fontSize: tall ? 30 : 26, color: INK_2 }}>{kicker}</span>
      </div>
      <div style={{ display: "flex", flexDirection: tall ? "column" : "row", justifyContent: "space-between" }}>
        {columns.map((c, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", width: tall ? 952 : 508 }}>
            {"heading" in c && c.heading && (
              <span style={{ marginTop: tall ? 6 : 0, fontSize: tall ? 30 : 25, color: INK_2 }}>{c.heading}</span>
            )}
            <div style={{ display: "flex", flexDirection: "column", borderTop: `2px solid ${LINE}` }}>{c.rows.map(row)}</div>
          </div>
        ))}
      </div>
      <span style={{ marginTop: tall ? 16 : "auto", fontSize: tall ? 30 : 26, color: INK_2 }}>{foot}</span>
      {tall && <SentFrom path={sentFrom} />}
    </div>,
    tall ? TALL : undefined,
  );
}
