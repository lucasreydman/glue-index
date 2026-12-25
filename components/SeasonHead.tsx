import Link from "next/link";
import type { SeasonBoard, SiteIndex } from "@/lib/types";
import { SeasonNav } from "./Pickers";
import { ShareButton } from "./ShareButton";

export type SeasonView = "everyone" | "stars" | "value";

type Props = {
  board: SeasonBoard;
  index: SiteIndex;
  view: SeasonView;
  label: string;
  /** What Share sends with the link, on the views that are shared as a list. */
  shareText?: string;
  children: React.ReactNode;
};

const SUFFIX: Record<SeasonView, string> = { everyone: "", stars: "/stars", value: "/value" };

/** Title, season picker and the Everyone / Stars / Value switch shared by the three season views. */
export function SeasonHead({ board, index, view, label, shareText, children }: Props) {
  const views: { view: SeasonView; label: string }[] = [
    { view: "everyone", label: "Everyone" },
    { view: "stars", label: "Stars" },
  ];
  if (board.salariesAsOf) views.push({ view: "value", label: "Value" });

  // Ranges are on the lines only while the method passes its backtest (scripts/lib/settled.ts).
  const reach = board.players[0]?.rankHigh ?? 0;
  const close = board.players.slice(1).filter((p) => p.rankLow !== undefined && p.rankLow <= reach).length;

  return (
    <>
      <header className="page-head">
        <div>
          <p className="meta">{label}</p>
          <h1 className="page-title">
            {board.season} {board.inProgress && <span className="page-title-dim">in progress</span>}
          </h1>
          <p className="page-sub">{children}</p>
        </div>
        <SeasonNav
          season={board.season}
          seasons={view === "value" ? index.valueSeasons : index.seasons}
          suffix={SUFFIX[view]}
        />
      </header>
      <div className="views">
        <nav className="toggle" aria-label="Season views">
          {views.map((v) => (
            <Link
              key={v.view}
              href={`/season/${board.season}${SUFFIX[v.view]}`}
              aria-current={v.view === view ? "page" : undefined}
            >
              {v.label}
            </Link>
          ))}
        </nav>
        {shareText && (
          <div className="actions">
            <ShareButton path={`/season/${board.season}${SUFFIX[view]}`} text={shareText} />
          </div>
        )}
      </div>
      {board.settled === false && (
        <p className="head-note">
          Early season. This is a small sample of {board.teamGames} {board.teamGames === 1 ? "game" : "games"}, so one
          good night can move a player a long way
        </p>
      )}
      {view === "everyone" && close > 0 && (
        <p className="head-note">
          On the games played, {close} {close === 1 ? "player is" : "players are"} too close to {board.players[0].name} to
          call. <Link href="/method#evidence">How that is worked out</Link>
        </p>
      )}
    </>
  );
}
