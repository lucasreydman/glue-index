// What the search dialog finds and in what order. No Node imports: this runs in the browser.
import { TEAM_WORDS, fold } from "./names.ts";
import { TEAMS, teamName } from "./teams.ts";

/** Id, name, team, and the last season played for anyone not on a team now. Listed best known first. */
export type FinderPlayer = [id: string, name: string, team: string, last?: string];

export type Hit = { kind: "player" | "team"; id: string; name: string; team: string; last?: string };

export const hrefFor = (h: Hit) => (h.kind === "team" ? `/team/${h.id}` : `/player/${h.id}`);

const MAX_PLAYERS = 20;
const MAX_TEAMS = 4;
/** Where a team goes when the letters typed look more like the start of a player's name. */
const TEAMS_AFTER = 3;

type Entry = { hit: Hit; text: string; joined: string };
const entry = (hit: Hit, words: string): Entry => {
  const text = fold(words);
  return { hit, text, joined: text.replaceAll(" ", "") };
};

export const TEAM_HITS: readonly Hit[] = TEAMS.map((t) => ({ kind: "team", id: t.code, name: teamName(t), team: t.code }));
const TEAM_ENTRIES = TEAM_HITS.map((h) => entry(h, `${h.name} ${h.id} ${TEAM_WORDS[h.id] ?? ""}`));

/** The few nicknames people type that share no letters with the start of the name. */
const NICKNAMES: Record<string, string> = {
  "Victor Wembanyama": "wemby",
  "Shai Gilgeous-Alexander": "sga",
  "Kevin Durant": "kd",
  "Chris Paul": "cp3",
};

export const playerEntries = (players: FinderPlayer[]): Entry[] =>
  players.map(([id, name, team, last]) => entry({ kind: "player", id, name, team, last }, `${name} ${NICKNAMES[name] ?? ""}`));

/** 0 the whole name, or a whole word of a current name ("ja" is Ja Morant), 1 every word typed starts a word, 2 the letters are in there somewhere, 3 no match. */
function tier(e: Entry, q: string, words: string[]): number {
  const padded = ` ${e.text} `;
  if (e.text === q || (!e.hit.last && padded.includes(` ${q} `))) return 0;
  if (words.every((w) => padded.includes(` ${w}`))) return 1;
  return e.joined.includes(words.join("")) ? 2 : 3;
}

/** Players keep the file's order inside each tier, so current and better known come first. */
export function find(query: string, players: Entry[]): Hit[] {
  const q = fold(query);
  if (!q) return [];
  const words = q.split(" ");

  const tiers: Hit[][] = [[], [], []];
  for (const e of players) tiers[tier(e, q, words)]?.push(e.hit);
  const people = tiers.flat().slice(0, MAX_PLAYERS);

  const teams = TEAM_ENTRIES.filter((e) => tier(e, q, words) < 2);
  // "den" and "heat" are teams outright, and so is most of a team's name. "ja" is more likely Ja Morant.
  const sure = q.length > 3 || teams.some((e) => e.text.split(" ").includes(q));
  const at = sure ? 0 : TEAMS_AFTER;
  return [...people.slice(0, at), ...teams.slice(0, MAX_TEAMS).map((e) => e.hit), ...people.slice(at)];
}
