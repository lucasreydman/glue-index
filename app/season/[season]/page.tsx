import type { Metadata } from "next";
import { Board } from "@/components/Board";
import { FormBlock } from "@/components/FormBlock";
import { Page } from "@/components/Page";
import { SeasonHead } from "@/components/SeasonHead";
import { getForm, getIndex, getSeason } from "@/lib/data";
import { count, mediumDate, signed } from "@/lib/format";
import { pageMeta } from "@/lib/meta";

type Props = { params: Promise<{ season: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const index = await getIndex();
  return index.seasons.map((season) => ({ season }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { season } = await params;
  const { players, inProgress } = await getSeason(season);
  const [first, second, third] = players;
  return pageMeta({
    title: `${season} NBA glue guys: ${first.name} ${inProgress ? "leads" : "led"} at ${signed(first.glue)}`,
    description: `All ${players.length} qualified players of ${season} ranked by GLUE. ${first.name} ${signed(first.glue)}, ${second.name} ${signed(second.glue)}, ${third.name} ${signed(third.glue)}. Sortable by steals, offensive fouls drawn, turnovers and more.`,
    path: `/season/${season}`,
    image: `/og/season/${season}`,
  });
}

export default async function SeasonPage({ params }: Props) {
  const { season } = await params;
  const [board, index, form] = await Promise.all([getSeason(season), getIndex(), getForm()]);

  return (
    <Page id={`season-${season}`}>
      <SeasonHead board={board} index={index} view="everyone" label="Season leaderboard">
        <span className="nowrap">
          {board.players.length} players at {count(board.minMinutes)}+ minutes
        </span>
        {board.inProgress && (
          <>
            {" "}
            · <span className="nowrap">{board.teamGames} of 82 games played</span>
            {board.asOf && (
              <>
                {" "}
                · <span className="nowrap">through {mediumDate(board.asOf)}</span>
              </>
            )}
          </>
        )}
        {!board.inProgress && board.teamGames < 82 && ` · ${board.teamGames}-game season`}
      </SeasonHead>

      <Board
        id={`season-${season}`}
        lines={board.players}
        kind="season"
        runnersTitle="Next nine"
        tableTitle="Every qualified player"
        between={form?.season === season && <FormBlock form={form} />}
      />
    </Page>
  );
}
