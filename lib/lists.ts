// The ranked lists that are shared as a list: who is on them, in what order, and how a picture of one is captioned.
import type { ValueRow } from "@/components/ValueTable";
import { getCareers, getIndex, getSeason, getTeam } from "./data";
import { count, signed, split } from "./format";
import { STAR_USAGE, USAGE_INDEX } from "./formula";
import { teamFor, teamName } from "./teams";
import type { SeasonBoard } from "./types";

type Entry = { rank: number; id: string; name: string; glue: number };
export type RankedList = {
  title: string;
  kicker: string;
  /** Ten players at most, in one or two parts. */
  parts: { heading?: string; rows: Entry[] }[];
  foot: string;
  /** What goes out with the link. */
  text: string;
};

const when = (b: Pick<SeasonBoard, "season" | "inProgress">) => `${b.season}${b.inProgress ? " so far" : ""}`;
const podium = (rows: Entry[]) => rows.slice(0, 3).map((r) => `${r.rank}. ${r.name} ${signed(r.glue)}`).join(", ");

/** High-usage players, ranked among themselves. Their scores are still measured against everyone. */
export const starLines = (board: SeasonBoard) =>
  board.players.filter((l) => l.v[USAGE_INDEX] >= STAR_USAGE).map((l, i) => ({ ...l, rank: i + 1 }));

/** GLUE per $1M. A ratio only means something for players who add GLUE, so the list is positive scores only. */
export const valueRows = (board: SeasonBoard): ValueRow[] =>
  board.players
    .filter((l) => l.salary && l.aav && l.glue > 0)
    .map((l) => ({
      rank: 0,
      overall: l.rank,
      id: l.id,
      name: l.name,
      team: l.team,
      min: l.min,
      glue: l.glue,
      ...split(l.c),
      salary: l.salary!,
      aav: l.aav!,
      per: l.glue / (l.salary! / 1e6),
    }))
    .sort((a, b) => b.per - a.per)
    .map((r, i) => ({ ...r, rank: i + 1 }));

export async function starList(season: string): Promise<RankedList | null> {
  const board = await getSeason(season);
  const stars = starLines(board);
  const last = stars.at(-1);
  if (!last) return null;
  const tail = last.rank > 3 ? `. Last of ${last.rank}: ${last.name} ${signed(last.glue)}` : "";
  return {
    title: "Gluiest stars",
    kicker: when(board),
    parts: [
      { heading: "Top five", rows: stars.slice(0, 5) },
      { heading: "Bottom five", rows: stars.slice(5).slice(-5) },
    ].filter((p) => p.rows.length > 0),
    foot: `By GLUE, among the ${stars.length} players at ${STAR_USAGE}%+ usage`,
    text: `Gluiest stars, ${when(board)}: ${podium(stars)}${tail}`,
  };
}

export async function valueList(season: string): Promise<RankedList | null> {
  if (!(await getIndex()).valueSeasons.includes(season)) return null;
  const board = await getSeason(season);
  const rows = valueRows(board).slice(0, 10).map(({ rank, id, name, per }) => ({ rank, id, name, glue: per }));
  if (rows.length === 0) return null;
  return {
    title: "Most GLUE per dollar",
    kicker: when(board),
    parts: [{ rows }],
    foot: "GLUE per $1M of this season's salary",
    text: `Most GLUE per $1M of salary, ${when(board)}: ${podium(rows)}`,
  };
}

export async function careerList(): Promise<RankedList> {
  const [careers, { careerSeasons }] = await Promise.all([getCareers(), getIndex()]);
  return {
    title: "Most career GLUE",
    kicker: `Since ${careerSeasons.first}`,
    parts: [{ rows: careers.slice(0, 10) }],
    foot: `Every finished season added up, ${count(careers.length)} players`,
    text: `Most career GLUE since ${careerSeasons.first}: ${podium(careers)}`,
  };
}

async function teamList(code: string): Promise<RankedList | null> {
  const team = teamFor(code);
  if (!team) return null;
  const page = await getTeam(code);
  if (page.players.length === 0) return null;
  return {
    title: teamName(team),
    kicker: `Glue guys, ${when(page)}`,
    parts: [{ rows: page.players.slice(0, 10) }],
    foot: `By GLUE, with ranks among ${page.of} players in the league`,
    text: page.verdict,
  };
}

/** The list a page is about, from the parts of its address. Null for any other page. */
export async function listAt(page: string[]): Promise<RankedList | null> {
  const [kind, key, view] = page;
  if (page.length === 1 && kind === "careers") return careerList();
  if (page.length === 2 && kind === "team") return teamList(key);
  if (page.length !== 3 || kind !== "season" || !(await getIndex()).seasons.includes(key)) return null;
  return view === "stars" ? starList(key) : view === "value" ? valueList(key) : null;
}
