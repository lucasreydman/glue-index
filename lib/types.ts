// Shapes of the scored JSON that scripts/build-data.ts writes and the site reads.

export type Game = { id: string; home: string; away: string; homePts: number; awayPts: number };

/** A game to come, on its Eastern date. `tip` is absent while the time is not set. */
export type ScheduledGame = { date: string; home: string; away: string; tip?: string };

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

/** The generated words for a night (lib/verdict.ts), built only from nights up to that date. */
export type NightVerdict = {
  text: string;
  /** The winner's two largest contributions, in plain words. */
  reasons: string[];
  /** A game was still missing, so the winner can change and no records are claimed. */
  provisional: boolean;
};

export type Night = {
  date: string;
  season: string;
  games: Game[];
  /** Games played or under way that night with no complete box score yet. Absent when the night is complete. */
  missing?: { home: string; away: string }[];
  verdict?: NightVerdict;
  baseline: Baseline;
  players: Line[];
};

export type SeasonBoard = {
  season: string;
  inProgress: boolean;
  /** False while an in-progress season has too few games for its scores to mean much. */
  settled: boolean;
  /** Last game date included, when nightly data exists for the season. */
  asOf: string | null;
  teamGames: number;
  minMinutes: number;
  mean: number[];
  sd: number[];
  /** When contract data was last pulled, if this season has any. */
  salariesAsOf: string | null;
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

/** The generated words for a player's current or most recent qualified season, or for his latest night. */
export type PlayerVerdict = {
  text: string;
  /** Players on that board with a score above zero, for the rank bar. Null without one. */
  above: number | null;
};

export type PlayerFile = {
  id: string;
  name: string;
  verdict?: PlayerVerdict;
  /** His last scored night, when he has played this season but not enough to qualify. It leads his page. */
  latest?: string;
  career: CareerRow | null;
  seasons: PlayerSeason[];
  games: PlayerGame[];
  /** Up to three players with the nearest contributions in the newest season above. Empty when nobody is near. */
  similar?: Pick<Line, "id" | "name" | "team" | "glue">[];
};

export type SiteIndex = {
  generatedAt: string;
  /** When the newest season's totals were last pulled from the source. */
  updatedAt: string;
  /** What scores look like across every stored night, quoted on /method. */
  scale?: { from: string; games: number; median: number; p90: number; p99: number; medianWinner: number };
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
  /** Measured once, so it carries its own date. */
  measured: {
    on: string;
    season: string;
    players: number;
    secondChance: number;
  };
  award: AwardRow[];
  ranges: RankCheck;
};
