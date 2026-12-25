// Shapes of the scored JSON that scripts/build-data.ts writes and the site reads.

export type Game = { id: string; home: string; away: string; homePts: number; awayPts: number };

export type Line = {
  rank: number;
  id: string;
  name: string;
  team: string;
  /** Minutes played, one decimal. */
  min: number;
  gp: number;
  glue: number;
  /** Raw component values, in COMPONENTS order. */
  v: number[];
  /** Weighted z-score contributions, in COMPONENTS order. They sum to glue. */
  c: number[];
  pts: number;
  reb: number;
  ast: number;
  opp?: string;
  home?: boolean;
  /** This season's salary and the deal's average annual value, in dollars. Current season only. */
  salary?: number;
  aav?: number;
  /** Middle 80% of season ranks when the games are redrawn. Only where every night is stored. */
  rankLow?: number;
  rankHigh?: number;
};

export type Baseline = { games: number; from: string; to: string; mean: number[]; sd: number[] };

export type Night = {
  date: string;
  season: string;
  games: Game[];
  baseline: Baseline;
  players: Line[];
};

export type SeasonBoard = {
  season: string;
  inProgress: boolean;
  /** Last game date included, when nightly data exists for the season. */
  asOf: string | null;
  teamGames: number;
  minMinutes: number;
  mean: number[];
  sd: number[];
  /** When contract data was last pulled, if this season has any. */
  salariesAsOf: string | null;
  /** False while a season is too young for its order to mean much. */
  settled?: boolean;
  players: Line[];
};

export type PlayerSeason = Line & { season: string; of: number; inProgress: boolean };

export type PlayerGame = {
  date: string;
  season: string;
  team: string;
  opp: string;
  home: boolean;
  min: number;
  glue: number;
  rank: number;
  of: number;
  v: number[];
};

export type CareerRow = {
  rank: number;
  id: string;
  name: string;
  glue: number;
  seasons: number;
  first: string;
  last: string;
  avg: number;
  best: { season: string; glue: number };
  teams: string[];
};

export type PlayerFile = {
  id: string;
  name: string;
  career: CareerRow | null;
  seasons: PlayerSeason[];
  games: PlayerGame[];
};

export type SiteIndex = {
  generatedAt: string;
  latest: string;
  /** Scored seasons, newest first. */
  seasons: string[];
  /** Seasons that have contract data, for the value view. */
  valueSeasons: string[];
  /** Seasons with night-by-night data, newest first. */
  nightSeasons: string[];
  /** Every scored night, oldest first. */
  nights: string[];
  playerIds: string[];
  names: Record<string, string>;
  careerSeasons: { first: string; last: string };
};

/** How the rank ranges did when one half of a finished season was checked against the other. */
export type RankCheck = {
  /** The day scripts/check-ranges.ts ran. */
  measured: string;
  season: string;
  players: number;
  draws: number;
  splits: number;
  /** Share of second-half ranks inside the range, once the second half's own luck is allowed for. */
  coverage: number;
  /** The same without that allowance. */
  rawCoverage: number;
  /** As coverage, with the season cut at its midpoint and not at random. */
  calendarCoverage: number;
  /** The coverage needed before ranges are published, lowest and highest. */
  bar: [number, number];
  /** False when coverage missed the bar, in which case no ranges are published. */
  shown: boolean;
};

export type AwardRow = {
  season: string;
  id: string;
  name: string;
  source: string;
  /** Qualified players that season, or null if it is not scored. */
  of: number | null;
  /** Null if he did not qualify. */
  rank: number | null;
  glue: number | null;
};

/** Every statistic /method quotes, computed by scripts/lib/evidence.ts. */
export type Evidence = {
  asOf: string;
  /** moved: how many places the median player sits apart in the two halves. */
  oddEven: { season: string; players: number; r: number; moved: number };
  yearToYear: { pairs: number; players: number; from: string; to: string; r: number };
  nightsAgree: { season: string; players: number; r: { nights: number; r: number }[] };
  winning: { games: number; share: number; from: string; to: string };
  shaken: { season: string; runs: number; top: number; kept: number };
  looseBall: { season: string; players: number; r: number };
  freeThrows: { season: string; players: number; average: number };
  minutes: { seasons: number; low: number; high: number };
  stars: { seasons: number; count: number; above: number; fewest: number; most: number };
  /** Read once from pbpstats columns the raw files do not keep, so they carry their own date. */
  measured: {
    on: string;
    season: string;
    players: number;
    secondChance: number;
    chargesDrawn: number;
    charges: number;
    offensiveDrawn: number;
    offensive: number;
  };
  award: AwardRow[];
  ranges: RankCheck;
};
