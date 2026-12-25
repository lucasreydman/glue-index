import { getIndex, getSeason } from "@/lib/data";
import { card } from "@/lib/og";

type Props = { params: Promise<{ season: string }> };

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  const index = await getIndex();
  return index.seasons.map((season) => ({ season }));
}

export async function GET(_: Request, { params }: Props) {
  const { season } = await params;
  const board = await getSeason(season);
  const [first, ...rest] = board.players;
  return card({
    id: first.id,
    kicker: `${season} season${board.inProgress ? ", in progress" : ""} · rank 1`,
    name: first.name,
    score: first.glue,
    rows: rest.slice(0, 2).map((l) => ({ label: `${l.rank}. ${l.name}`, value: l.glue })),
    foot: `${board.players.length} qualified players ranked by GLUE`,
  });
}
