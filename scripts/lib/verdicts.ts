// Gathers the counts behind each verdict, walking the nights in date order so that
// no sentence ever knows about a later game.
import { STAR_USAGE, USAGE_INDEX } from "../../lib/formula.ts";
import type { Night, PlayerFile, SeasonBoard, SiteIndex } from "../../lib/types.ts";
import { MIN_WINDOW, gamesVerdict, latestVerdict, median, nightVerdict, seasonVerdict } from "../../lib/verdict.ts";

const ascending = (a: number, b: number) => a - b;

/** `nights` must be oldest first. */
export function addNightVerdicts(nights: Night[]): void {
  const scores: number[] = [];
  const winners: number[] = [];
  let season = "";
  let seasonWinners: number[] = [];
  let wins = new Map<string, number>();
  let played = new Map<string, number[]>();

  nights.forEach((night, i) => {
    if (night.season !== season) {
      season = night.season;
      seasonWinners = [];
      wins = new Map();
      played = new Map();
    }
    for (const l of night.players) {
      scores.push(l.glue);
      played.set(l.id, [...(played.get(l.id) ?? []), l.glue]);
    }
    const first = night.players[0];
    if (!first) return;

    const complete = !night.missing?.length;
    const tied = night.players.filter((l) => l.glue === first.glue);
    if (complete) for (const l of tied) wins.set(l.id, (wins.get(l.id) ?? 0) + 1);
    const window = seasonWinners.length >= MIN_WINDOW ? "season" : "all";
    const games = played.get(first.id)!;

    night.verdict = nightVerdict(night, {
      since: nights[0].date,
      playerGames: scores.length,
      reached: scores.filter((x) => x >= first.glue).length,
      nights: i + 1,
      winners: [...(window === "season" ? seasonWinners : winners)].sort(ascending),
      window,
      wins: wins.get(first.id) ?? 0,
      otherWins: Math.max(0, ...[...wins].filter(([id]) => id !== first.id).map(([, n]) => n)),
      games: games.length,
      seasonHigh: first.glue === Math.max(...games) && games.filter((g) => g === first.glue).length === 1,
    });
    if (complete) {
      winners.push(first.glue);
      seasonWinners.push(first.glue);
    }
  });
}

/** `minutes`: everyone's in the season in progress, qualified or not. */
export function addPlayerVerdicts(
  files: PlayerFile[],
  boards: SeasonBoard[],
  nights: Night[],
  minutes: Map<string, number>,
): void {
  const facts = new Map(
    boards.map((b) => [
      b.season,
      {
        above: b.players.filter((l) => l.glue > 0).length,
        stars: b.players.filter((l) => l.v[USAGE_INDEX] >= STAR_USAGE).map((l) => l.id),
      },
    ]),
  );
  const current = boards.find((b) => b.inProgress);
  const byDate = new Map(nights.map((n) => [n.date, n]));
  const newest = boards[0]?.season;
  const careers = files.filter((f) => f.career).length;
  const since = boards.at(-1)?.season ?? "";

  for (const f of files) {
    const season = f.seasons.at(-1);
    const min = minutes.get(f.id);
    const standing = current && !season?.inProgress && min !== undefined ? { min, bar: current.minMinutes } : null;
    const last = f.games.at(-1);
    if (current && !season?.inProgress && last?.season === current.season) {
      const { players } = byDate.get(last.date)!;
      f.latest = last.date;
      f.verdict = {
        text: latestVerdict(players.find((l) => l.id === f.id)!, players.length, last.date, standing),
        above: players.filter((l) => l.glue > 0).length,
      };
      continue;
    }
    if (!season) {
      f.verdict = { text: gamesVerdict(f.games, nights[0].date, standing), above: null };
      continue;
    }
    const { above, stars } = facts.get(season.season)!;
    const star = stars.indexOf(f.id);
    f.verdict = {
      text: seasonVerdict({
        season,
        star: star < 0 ? null : { rank: star + 1, of: stars.length },
        carried: f.seasons.filter((s) => s.v[USAGE_INDEX] >= STAR_USAGE).length * 2 >= f.seasons.length,
        standing,
        // Someone with no game in the newest season and none of its minutes: the career is the story.
        career:
          f.career && f.career.seasons > 1 && season.season !== newest && !standing && !f.games.some((g) => g.season === newest)
            ? { glue: f.career.glue, rank: f.career.rank, of: careers, since }
            : null,
      }),
      above,
    };
  }
}

/** The spread of every stored score, so /method can say what a good night looks like. */
export function scoreScale(nights: Night[]): SiteIndex["scale"] {
  if (nights.length === 0) return undefined;
  const all = nights.flatMap((n) => n.players.map((l) => l.glue)).sort(ascending);
  const at = (p: number) => all[Math.floor(p * (all.length - 1))];
  const winners = nights.flatMap((n) => n.players.slice(0, 1).map((l) => l.glue)).sort(ascending);
  return {
    from: nights[0].date,
    games: all.length,
    median: at(0.5),
    p90: at(0.9),
    p99: at(0.99),
    medianWinner: median(winners),
  };
}
