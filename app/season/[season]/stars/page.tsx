import type { Metadata } from "next";
import { Board } from "@/components/Board";
import { Page } from "@/components/Page";
import { SeasonHead } from "@/components/SeasonHead";
import { getIndex, getSeason } from "@/lib/data";
import { signed } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { STAR_USAGE } from "@/lib/formula";
import { starLines, starList } from "@/lib/lists";

type Props = { params: Promise<{ season: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const index = await getIndex();
  return index.seasons.map((season) => ({ season }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { season } = await params;
  const stars = starLines(await getSeason(season));
  const top = stars[0] ? `${stars[0].name} is first of ${stars.length} at ${signed(stars[0].glue)}. ` : "";
  return pageMeta({
    title: `Gluiest NBA stars, ${season}`,
    description: `${top}Players at ${STAR_USAGE}% usage or more in ${season}, ranked by the possessions they win and the mistakes they avoid.`,
    path: `/season/${season}/stars`,
    image: stars[0] && `/og/season/${season}/stars`,
  });
}

export default async function StarsPage({ params }: Props) {
  const { season } = await params;
  const [board, index, list] = await Promise.all([getSeason(season), getIndex(), starList(season)]);
  const stars = starLines(board);
  const positive = stars.filter((l) => l.glue > 0).length;

  return (
    <Page id={`stars-${season}`}>
      <SeasonHead board={board} index={index} view="stars" label="Gluiest stars" shareText={list?.text}>
        <span className="nowrap">
          {stars.length} players at {STAR_USAGE}%+ usage
        </span>{" "}
        ·{" "}
        <span className="nowrap">
          {positive} {positive === 1 ? "scores" : "score"} above zero
        </span>
      </SeasonHead>

      {stars.length > 0 ? (
        <>
          <Board
            id={`stars-${season}`}
            lines={stars}
            kind="season"
            runnersTitle="Next nine"
            tableTitle="Every star"
            sharedAsList
          />
          <p className="baseline">Qualified players, scored against the whole league</p>
        </>
      ) : (
        <p className="empty">No qualified player is at {STAR_USAGE}% usage yet</p>
      )}
    </Page>
  );
}
