// Name matching shared by the search boxes and the contract matcher. No Node imports: this runs in the browser.

/** Lower case, no accents or punctuation: "Nikola Jokić" and "nikola jokic", "P.J. Tucker" and "pj tucker" agree. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’]/g, "")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** As fold, and without a generational suffix, so "Jaren Jackson Jr." equals "Jaren Jackson". */
export function nameKey(name: string): string {
  return fold(name).replace(/\s+(jr|sr|ii|iii|iv|v)$/, "");
}

/** Words people use for each team, current and past codes. */
export const TEAM_WORDS: Record<string, string> = {
  ATL: "atlanta hawks", BOS: "boston celtics", BKN: "brooklyn nets", CHA: "charlotte hornets bobcats",
  CHI: "chicago bulls", CLE: "cleveland cavaliers cavs", DAL: "dallas mavericks mavs", DEN: "denver nuggets",
  DET: "detroit pistons", GSW: "golden state warriors", HOU: "houston rockets", IND: "indiana pacers",
  LAC: "los angeles clippers", LAL: "los angeles lakers", MEM: "memphis grizzlies", MIA: "miami heat",
  MIL: "milwaukee bucks", MIN: "minnesota timberwolves wolves", NJN: "new jersey nets", NOH: "new orleans hornets",
  NOK: "new orleans oklahoma city hornets", NOP: "new orleans pelicans", NYK: "new york knicks",
  OKC: "oklahoma city thunder", ORL: "orlando magic", PHI: "philadelphia philly 76ers sixers", PHX: "phoenix suns",
  POR: "portland trail blazers", SAC: "sacramento kings", SAS: "san antonio spurs", SEA: "seattle supersonics sonics",
  TOR: "toronto raptors", UTA: "utah jazz", WAS: "washington wizards",
};

/** Whether a row matches what was typed: part of the name, a team code, or the start of any word in the team's name. */
export function matches(query: string, name: string, team = ""): boolean {
  const q = fold(query);
  if (!q || fold(name).includes(q)) return true;
  if (!team) return false;
  if (team.toLowerCase() === q) return true;
  return q.length >= 3 && ` ${TEAM_WORDS[team] ?? ""}`.includes(` ${q}`);
}
