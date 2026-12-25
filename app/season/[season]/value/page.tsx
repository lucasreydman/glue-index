import type { Metadata } from "next";
import { Page } from "@/components/Page";
import { SeasonHead } from "@/components/SeasonHead";
import { ValueTable } from "@/components/ValueTable";
import { getIndex, getSeason } from "@/lib/data";
import { mediumDate } from "@/lib/format";
import { valueList, valueRows } from "@/lib/lists";
import { pageMeta } from "@/lib/meta";

type Props = { params: Promise<{ season: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const index = await getIndex();
  return index.valueSeasons.map((season) => ({ season }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { season } = await params;
  return pageMeta({
    title: `Best value NBA glue guys, ${season}`,
    description: `Players with a positive GLUE score in ${season}, ranked by GLUE per $1M of salary, with this season's pay and the average a year on the deal.`,
    path: `/season/${season}/value`,
    image: `/og/season/${season}/value`,
  });
}

export default async function ValuePage({ params }: Props) {
  const { season } = await params;
  const [board, index, list] = await Promise.all([getSeason(season), getIndex(), valueList(season)]);
  const rows = valueRows(board);
  const unlisted = board.players.filter((l) => !l.salary).length;

  return (
    <Page id={`value-${season}`}>
      <SeasonHead board={board} index={index} view="value" label="Most GLUE per dollar" shareText={list?.text}>
        <span className="nowrap">{rows.length} players with a positive score and a listed contract</span> ·{" "}
        <span className="nowrap">ranked by GLUE per $1M of this season&rsquo;s salary</span> ·{" "}
        <span className="nowrap">
          contracts from Basketball Reference, {board.salariesAsOf && mediumDate(board.salariesAsOf)}
        </span>
        {unlisted > 0 && (
          <>
            {" "}
            · <span className="nowrap">{unlisted} qualified players have no listed contract, mostly two-way deals</span>
          </>
        )}
      </SeasonHead>

      <ValueTable id={`value-${season}`} rows={rows} />
    </Page>
  );
}
