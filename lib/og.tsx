// Link preview images in the site's own look: ledger paper, two inks, one highlighter.
// The renderer supports flexbox and a subset of CSS, so sizes are set here and not in globals.css.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { signed } from "./format";
import { ACRONYM } from "./formula";
import { SITE_URL } from "./meta";
import { ogFace } from "./og-face";

/** A link preview. */
const WIDE = { width: 1200, height: 630 };
/** A picture to send: about as tall as a phone shows without opening it. */
export const TALL = { width: 1080, height: 1350 };

const PAPER = "#eef1ea";
export const INK = "#14201b";
export const INK_2 = "#45544c";
export const LINE = "rgba(20, 32, 27, 0.24)";
export const CREDIT = "#1b5e4b";
export const DEBIT = "#b3261e";
export const MARK = "#f4c430";

const font = (file: string) => readFile(path.join(process.cwd(), "assets", "fonts", file));
const fonts = Promise.all([
  font("SofiaSansExtraCondensed-SemiBold.ttf"),
  font("SofiaSans-Regular.ttf"),
  font("SometypeMono-Regular.ttf"),
]);

export const ink = (x: number) => (x < 0 ? DEBIT : CREDIT);

export type CardRow = { label: string; value: number };
type Card = {
  /** Whose photo to draw. */
  id: string;
  /** Small line above the name. */
  kicker: string;
  name: string;
  score: number;
  /** Lines under the name, each with a bar drawn to one scale. */
  rows: CardRow[];
  foot: string;
};

export async function render(children: React.ReactNode, size = WIDE) {
  const [display, sans, mono] = await fonts;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "48px 64px",
          background: PAPER,
          color: INK,
          fontFamily: "Sans",
          fontSize: 32,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", paddingBottom: 24, borderBottom: `2px solid ${LINE}` }}>
          <svg width="44" height="44" viewBox="0 0 20 20">
            <rect x="10" y="2" width="9" height="4" fill={CREDIT} />
            <rect x="10" y="8" width="5" height="4" fill={CREDIT} />
            <rect x="3" y="14" width="7" height="4" fill={DEBIT} />
          </svg>
          <span style={{ marginLeft: 16, fontFamily: "Display", fontSize: 52, lineHeight: 1 }}>GLUE Index</span>
          <span style={{ marginLeft: "auto", fontSize: 28, color: INK_2 }}>{ACRONYM}</span>
        </div>
        {children}
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Display", data: display, weight: 600, style: "normal" },
        { name: "Sans", data: sans, weight: 400, style: "normal" },
        { name: "Mono", data: mono, weight: 400, style: "normal" },
      ],
    },
  );
}

/** A bust standing on whatever is under it, or his initials when there is no photo. `height` is of a 26:19 picture. */
export function OgBust({ face, name, height }: { face: string | null; name: string; height: number }) {
  if (face) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={face} alt="" width={Math.round((height * 26) / 19)} height={height} />;
  }
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: height,
        height,
        background: LINE,
        fontFamily: "Display",
        fontSize: height * 0.5,
        color: INK_2,
      }}
    >
      {initials(name)}
    </div>
  );
}

export const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

/** The highlighter, drawn behind a line of display type. */
export function Marked({ children, size, on = true }: { children: string; size: number; on?: boolean }) {
  return (
    <div style={{ display: "flex", position: "relative", alignSelf: "flex-start" }}>
      {on && (
        <div style={{ position: "absolute", left: -8, right: -8, top: size * 0.56, height: size * 0.32, background: MARK }} />
      )}
      <span style={{ fontFamily: "Display", fontSize: size, lineHeight: 1, whiteSpace: "nowrap" }}>{children}</span>
    </div>
  );
}

/** The page's address along the bottom of a card that travels without its link. */
export function SentFrom({ path }: { path: string }) {
  return (
    <span style={{ marginTop: "auto", fontFamily: "Mono", fontSize: 24, color: INK_2 }}>
      {`${new URL(SITE_URL).host}${path}`}
    </span>
  );
}

/** The largest size, up to `most`, at which a line of display type fits `width`. The face averages 0.4em a letter. */
export const fitType = (text: string, width: number, most: number) => Math.min(most, Math.floor(width / (text.length * 0.4)));

/** A name, its score and the reasons for it. */
export async function card({ id, kicker, name, score, rows, foot }: Card) {
  const face = await ogFace(id);
  if (face) return faceCard({ kicker, name, score, rows, foot }, face);
  // The display face averages about 0.38em a letter: long names shrink to stay on one line.
  const size = Math.min(136, Math.floor(740 / (name.length * 0.38)));
  const scale = Math.max(1, ...rows.map((r) => Math.abs(r.value)));

  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <span style={{ marginTop: 32, fontFamily: "Mono", fontSize: 26, color: INK_2 }}>{kicker}</span>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 150 }}>
        <div style={{ display: "flex", position: "relative" }}>
          <div
            style={{
              position: "absolute",
              left: -8,
              right: -8,
              top: size * 0.56,
              height: size * 0.36,
              background: MARK,
            }}
          />
          <span style={{ fontFamily: "Display", fontSize: size, lineHeight: 1 }}>{name}</span>
        </div>
        <span style={{ fontFamily: "Display", fontSize: 152, lineHeight: 1, color: ink(score) }}>{signed(score)}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 16, borderTop: `2px solid ${LINE}` }}>
        {rows.map((r) => (
          <div
            key={r.label}
            style={{ display: "flex", alignItems: "center", height: 76, borderBottom: `1px solid ${LINE}` }}
          >
            <span style={{ width: 560, fontSize: 38 }}>{r.label}</span>
            <div style={{ display: "flex", flex: 1 }}>
              <div style={{ width: `${(Math.abs(r.value) / scale) * 100}%`, height: 20, background: ink(r.value) }} />
            </div>
            <span
              style={{ width: 150, justifyContent: "flex-end", fontFamily: "Mono", fontSize: 32, color: ink(r.value) }}
            >
              {signed(r.value)}
            </span>
          </div>
        ))}
      </div>
      <span style={{ marginTop: "auto", fontSize: 28, color: INK_2 }}>{foot}</span>
    </div>,
  );
}

/** The same with his photo standing on the rule, as at the top of the site's own pages. */
function faceCard({ kicker, name, score, rows, foot }: Omit<Card, "id">, face: string) {
  const [first, ...rest] = name.split(" ");
  const lines = rest.length > 0 ? [first, rest.join(" ")] : [first];
  const size = Math.min(112, Math.floor(560 / (Math.max(...lines.map((l) => l.length)) * 0.4)));
  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ display: "flex", height: 294, borderBottom: `4px solid ${INK}` }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <span style={{ marginTop: 18, marginBottom: 4, whiteSpace: "nowrap", fontFamily: "Mono", fontSize: 26, color: INK_2 }}>{kicker}</span>
          {lines.map((line) => (
            <div key={line} style={{ display: "flex", position: "relative", alignSelf: "flex-start" }}>
              <div
                style={{
                  position: "absolute",
                  left: -8,
                  right: -8,
                  top: size * 0.56,
                  height: size * 0.32,
                  background: MARK,
                }}
              />
              <span style={{ fontFamily: "Display", fontSize: size, lineHeight: 1 }}>{line}</span>
            </div>
          ))}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={face} alt="" width={386} height={282} style={{ alignSelf: "flex-end" }} />
      </div>
      <div style={{ display: "flex", flex: 1, alignItems: "center" }}>
        <span style={{ width: 330, fontFamily: "Display", fontSize: 150, lineHeight: 1, color: ink(score) }}>
          {signed(score)}
        </span>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          {rows.map((r) => (
            <div
              key={r.label}
              style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", borderBottom: `1px solid ${LINE}` }}
            >
              <span style={{ fontSize: 36 }}>{r.label}</span>
              <span style={{ fontFamily: "Mono", fontSize: 32, color: ink(r.value) }}>{signed(r.value)}</span>
            </div>
          ))}
          <span style={{ marginTop: 10, fontSize: 26, color: INK_2 }}>{foot}</span>
        </div>
      </div>
    </div>,
  );
}

/** For pages that are not about one player. */
export function plainCard(title: string, text: string) {
  return render(
    <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
      <span style={{ fontFamily: "Display", fontSize: 128, lineHeight: 1 }}>{title}</span>
      <span style={{ marginTop: 32, maxWidth: 940, fontSize: 40, lineHeight: 1.35, color: INK_2 }}>{text}</span>
    </div>,
  );
}
