import { notFound } from "next/navigation";
import { getIndex, getPlayer } from "@/lib/data";
import { mediumDate, ordinal } from "@/lib/format";
import { card, plainCard } from "@/lib/og";
import { seasonCauses } from "@/lib/verdict";

type Props = { params: Promise<{ id: string }> };

// Over a thousand images would slow every daily build. Each one is drawn the first time it
// is asked for and then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function GET(_: Request, { params }: Props) {
  const { id } = await params;
  const index = await getIndex();
  if (!Object.hasOwn(index.names, id)) notFound();
  const { name, seasons, games } = await getPlayer(id);

  const season = seasons.at(-1);
  if (season) {
    return card({
      id,
      kicker: `${season.season} season${season.inProgress ? ", in progress" : ""}`,
      name,
      score: season.glue,
      rows: seasonCauses(season),
      foot: `${ordinal(season.rank)} of ${season.of} qualified players by GLUE`,
    });
  }
  if (games.length === 0) return plainCard(name, "NBA player on GLUE Index");
  const best = games.reduce((a, g) => (g.glue > a.glue ? g : a));
  return card({
    id,
    kicker: `Best game · ${mediumDate(best.date)}`,
    name,
    score: best.glue,
    rows: [],
    foot: `${ordinal(best.rank)} of ${best.of} players that night. No qualified season yet`,
  });
}
