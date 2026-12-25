import { getIndex, getNight } from "@/lib/data";
import { signed } from "@/lib/format";
import { DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/meta";
import type { Night } from "@/lib/types";
import { nightTitle } from "@/lib/verdict";

export const dynamic = "force-static";

const ENTRIES = 30;

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Around midnight Eastern after the games, whenever the build ran: the same nights always give the
 * same file, and no entry is dated later than the job that could have published it.
 */
function stamp(date: string): string {
  const next = new Date(`${date}T04:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().replace(".000", "");
}

function entry(night: Night): string {
  const url = `${SITE_URL}/night/${night.date}`;
  const top = night.players
    .slice(0, 5)
    .map((l) => `<li><a href="${SITE_URL}/player/${l.id}">${escape(l.name)}</a>, ${l.team}, ${signed(l.glue)}</li>`)
    .join("");
  const html = `<p>${escape(night.verdict?.text ?? "")}</p><ol>${top}</ol>`;
  return `  <entry>
    <id>${url}</id>
    <title>${escape(nightTitle(night))}</title>
    <link rel="alternate" type="text/html" href="${url}"/>
    <published>${stamp(night.date)}</published>
    <updated>${stamp(night.date)}</updated>
    <summary>${escape(night.verdict?.text ?? "")}</summary>
    <content type="html">${escape(html)}</content>
  </entry>`;
}

/** One entry per night. A night with a game still to come waits until it is complete. */
export async function GET() {
  const index = await getIndex();
  const nights: Night[] = [];
  for (const date of [...index.nights].reverse()) {
    if (nights.length === ENTRIES) break;
    const night = await getNight(date);
    if (!night.missing?.length && night.players.length > 0) nights.push(night);
  }
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">
  <id>${SITE_URL}/</id>
  <title>${SITE_NAME}</title>
  <subtitle>${escape(DESCRIPTION)}</subtitle>
  <link rel="self" type="application/atom+xml" href="${SITE_URL}/feed.xml"/>
  <link rel="alternate" type="text/html" href="${SITE_URL}/"/>
  <author><name>${SITE_NAME}</name></author>
  <updated>${stamp(nights[0]?.date ?? index.latest)}</updated>
${nights.map(entry).join("\n")}
</feed>
`;
  return new Response(xml, { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
}
