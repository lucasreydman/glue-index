import { getIndex, getNight } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { card } from "@/lib/og";
import { stillToCome, topReasons } from "@/lib/verdict";

type Props = { params: Promise<{ date: string }> };

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  const index = await getIndex();
  return index.nights.map((date) => ({ date }));
}

export async function GET(_: Request, { params }: Props) {
  const { date } = await params;
  const night = await getNight(date);
  const [first, second] = night.players;
  const reasons = night.verdict?.reasons ?? [];
  const role = night.missing?.length
    ? "Leading so far"
    : second?.glue === first.glue
      ? `Tied with ${second.name}`
      : "Glue guy of the night";
  return card({
    id: first.id,
    kicker: `${role} · ${shortDate(date)}, ${date.slice(0, 4)}`,
    name: first.name,
    score: first.glue,
    rows: topReasons(first).map((i, n) => ({
      label: reasons[n][0].toUpperCase() + reasons[n].slice(1),
      value: first.c[i],
    })),
    foot: night.missing?.length
      ? stillToCome(night)
      : `First of ${night.players.length} players at 15+ minutes, ${night.games.length} ${night.games.length === 1 ? "game" : "games"}`,
  });
}
