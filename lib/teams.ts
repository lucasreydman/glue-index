// The thirty current teams, and the codes older seasons used. No Node imports: this runs in the browser.

export type Team = { code: string; city: string; name: string; nbaId: number };

const LIST: [string, string, string, number][] = [
  ["ATL", "Atlanta", "Hawks", 37], ["BOS", "Boston", "Celtics", 38], ["BKN", "Brooklyn", "Nets", 51],
  ["CHA", "Charlotte", "Hornets", 66], ["CHI", "Chicago", "Bulls", 41], ["CLE", "Cleveland", "Cavaliers", 39],
  ["DAL", "Dallas", "Mavericks", 42], ["DEN", "Denver", "Nuggets", 43], ["DET", "Detroit", "Pistons", 65],
  ["GSW", "Golden State", "Warriors", 44], ["HOU", "Houston", "Rockets", 45], ["IND", "Indiana", "Pacers", 54],
  ["LAC", "LA", "Clippers", 46], ["LAL", "Los Angeles", "Lakers", 47], ["MEM", "Memphis", "Grizzlies", 63],
  ["MIA", "Miami", "Heat", 48], ["MIL", "Milwaukee", "Bucks", 49], ["MIN", "Minnesota", "Timberwolves", 50],
  ["NOP", "New Orleans", "Pelicans", 40], ["NYK", "New York", "Knicks", 52], ["OKC", "Oklahoma City", "Thunder", 60],
  ["ORL", "Orlando", "Magic", 53], ["PHI", "Philadelphia", "76ers", 55], ["PHX", "Phoenix", "Suns", 56],
  ["POR", "Portland", "Trail Blazers", 57], ["SAC", "Sacramento", "Kings", 58], ["SAS", "San Antonio", "Spurs", 59],
  ["TOR", "Toronto", "Raptors", 61], ["UTA", "Utah", "Jazz", 62], ["WAS", "Washington", "Wizards", 64],
];

export const TEAMS: readonly Team[] = LIST.map(([code, city, name, n]) => ({ code, city, name, nbaId: 1610612700 + n }));
const BY_CODE = new Map(TEAMS.map((t) => [t.code, t]));

/** Undefined for a code no current team uses, such as SEA or NJN. */
export const teamFor = (code: string): Team | undefined => BY_CODE.get(code);
export const teamName = (t: Team) => `${t.city} ${t.name}`;

const OLD_NAMES: Record<string, string> = {
  NJN: "New Jersey Nets",
  NOH: "New Orleans Hornets",
  NOK: "New Orleans/Oklahoma City Hornets",
  SEA: "Seattle SuperSonics",
};
/** For a team that no longer exists, whose code few people know. */
export const oldTeamName = (code: string) => OLD_NAMES[code] ?? code;
export const logoUrl = (t: Team) => `https://cdn.nba.com/logos/nba/${t.nbaId}/primary/L/logo.svg`;
/** The three sizes the NBA keeps: about 15, 55 and 190 KB. */
export type FaceSize = "260x190" | "520x380" | "1040x760";
export const faceUrl = (playerId: string, size: FaceSize = "260x190") =>
  `https://cdn.nba.com/headshots/nba/latest/${size}/${playerId}.png`;
