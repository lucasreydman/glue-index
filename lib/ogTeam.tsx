// The team preview image: logo, name, and the three players with the most GLUE.
import { signed } from "./format";
import { CREDIT, DEBIT, INK_2, LINE, MARK, render } from "./og";
import type { TeamPage } from "./teamTypes";
import { type Team, logoUrl, teamName } from "./teams";

/** The logo as a data address. Null if the NBA's server does not answer: the card works without it. */
async function logo(team: Team): Promise<string | null> {
  try {
    const res = await fetch(logoUrl(team), { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return `data:image/svg+xml;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function teamCard(team: Team, { season, inProgress, of, players }: TeamPage) {
  const src = await logo(team);
  const name = teamName(team);
  const size = Math.min(112, Math.floor((src ? 860 : 1060) / (name.length * 0.38)));
  const rows = players.slice(0, 3);
  const scale = Math.max(1, ...rows.map((r) => Math.abs(r.glue)));

  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ display: "flex", alignItems: "center", height: 172 }}>
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" width={156} height={156} style={{ marginRight: 28 }} />
        )}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontFamily: "Mono", fontSize: 26, color: INK_2 }}>
            {`Glue guys · ${season}${inProgress ? " so far" : ""}`}
          </span>
          <span style={{ marginTop: 8, fontFamily: "Display", fontSize: size, lineHeight: 1 }}>{name}</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 8, borderTop: `2px solid ${LINE}` }}>
        {rows.map((r, i) => {
          const ink = r.glue < 0 ? DEBIT : CREDIT;
          return (
            <div key={r.id} style={{ display: "flex", alignItems: "center", height: 70, borderBottom: `1px solid ${LINE}` }}>
              <div style={{ display: "flex", width: 560 }}>
                <span
                  style={{
                    padding: "0 8px",
                    marginLeft: -8,
                    fontSize: 38,
                    ...(i === 0 && { backgroundImage: `linear-gradient(transparent 52%, ${MARK} 52%, ${MARK} 88%, transparent 88%)` }),
                  }}
                >
                  {r.name}
                </span>
              </div>
              <div style={{ display: "flex", flex: 1 }}>
                <div style={{ width: `${(Math.abs(r.glue) / scale) * 100}%`, height: 20, background: ink }} />
              </div>
              <span style={{ width: 150, justifyContent: "flex-end", fontFamily: "Mono", fontSize: 32, color: ink }}>
                {signed(r.glue)}
              </span>
            </div>
          );
        })}
      </div>
      <span style={{ marginTop: "auto", fontSize: 28, color: INK_2 }}>
        {rows.length > 0 ? `Season GLUE, among ${of} qualified players. Zero is average` : "Nobody has the minutes to qualify yet"}
      </span>
    </div>,
  );
}
