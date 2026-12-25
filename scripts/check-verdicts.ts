// Reads every generated verdict back and derives each number in it again, straight from the
// scored nights and seasons and without using lib/verdict.ts. Run after build-data.ts:
//   node scripts/check-verdicts.ts
import path from "node:path";
import type { CareerRow, Line, Night, PlayerFile, SeasonBoard, SiteIndex } from "../lib/types.ts";
import { RAW, ROOT, type RawSeason, readJson } from "./lib/pbp.ts";

const SITE = path.join(ROOT, "data", "site");
const index = await readJson<SiteIndex>(path.join(SITE, "index.json"));
const nights = await Promise.all(index.nights.map((d) => readJson<Night>(path.join(SITE, "nights", `${d}.json`))));

let checked = 0;
const failures: string[] = [];
const number = (s: string) => Number(s.replace(/,/g, "").replace("−", "-").replace("+", ""));

function verify(where: string, text: string, claims: [string, RegExp, (m: RegExpMatchArray) => boolean][]): number {
  let used = 0;
  for (const [what, pattern, holds] of claims) {
    const m = text.match(pattern);
    if (!m) continue;
    used++;
    checked++;
    if (!holds(m)) failures.push(`${where}: ${what} in "${text}"`);
  }
  return used;
}

// Phrase in the sentence, column in the data. Longer phrases first: "offensive foul" is part of three of them.
const COLUMN: [RegExp, number][] = [
  [/([\d]+|no) offensive fouls? drawn/, 2],
  [/([\d]+|no) offensive fouls? committed/, 10],
  [/([\d]+|no) offensive rebounds?/, 3],
  [/([\d]+|no) loose ball fouls? drawn/, 6],
  [/([\d]+|no) loose ball fouls? committed/, 13],
  [/([\d]+|no) recovered blocks?/, 1],
  [/([\d]+|no) steals?/, 0],
  [/([\d]+|no) threes?/, 4],
  [/([\d]+|no) free throws?/, 5],
  [/([\d]+|no) missed free throws?/, 11],
  [/([\d]+|no) live-ball turnovers?/, 7],
  [/([\d]+|no) bad fouls?/, 9],
  [/([\d]+|no) shots? sent back/, 12],
];

nights.forEach((night, i) => {
  const text = night.verdict?.text ?? "";
  const [first, second] = night.players;
  if (/undefined|NaN|null|Infinity|  /.test(text) || !text.endsWith(".")) failures.push(`${night.date}: broken text "${text}"`);
  if (!text.startsWith(first.name)) failures.push(`${night.date}: does not name the winner`);

  const before = nights.slice(0, i);
  const soFar = nights.slice(0, i + 1);
  const all = soFar.flatMap((n) => n.players);
  const reached = all.filter((l) => l.glue >= first.glue).length;
  const complete = before.filter((n) => !n.missing?.length);
  const inSeason = complete.filter((n) => n.season === night.season);
  const window = (text.includes("this season") && !text.includes("since") ? inSeason : inSeason.length >= 8 ? inSeason : complete).map(
    (n) => n.players[0].glue,
  );
  const less = window.filter((x) => x < first.glue).length;
  const sorted = [...window].sort((a, b) => a - b);
  const mid = (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
  const wins = new Map<string, number>();
  for (const n of [...inSeason, night]) {
    for (const l of n.players) if (l.glue === n.players[0].glue) wins.set(l.id, (wins.get(l.id) ?? 0) + 1);
  }
  const mine = wins.get(first.id)!;
  const others = Math.max(0, ...[...wins].filter(([id]) => id !== first.id).map(([, n]) => n));
  const games = soFar.filter((n) => n.season === night.season).flatMap((n) => n.players.filter((l) => l.id === first.id));
  const gap = (first.glue - second.glue).toFixed(2);

  const claims = verify(night.date, text, [
    ["score", /(?:^|\. )([+−]\d+\.\d\d)(?:,|\.| was| is| would)/, (m) => number(m[1]) === first.glue],
    ["gap", / by (?:a clear )?([\d.]+)(?:,| for)/, (m) => m[1] === gap],
    ["close", /edged (.+?) by/, (m) => m[1] === second.name && Number(gap) < 0.5 && Number(gap) > 0],
    ["usage", /([\d.]+)% usage/, (m) => Number(m[1]) === Number(first.v[8].toFixed(1))],
    ["reached", /only ([\d,]+) of ([\d,]+) player-games/, (m) => number(m[1]) === reached && number(m[2]) === all.length],
    ["record", /highest of ([\d,]+) player-games/, (m) => number(m[1]) === all.length && reached === 1],
    ["early place", /was the (?:(\d+)\w\w )?highest score in the first (\d+) nights/, (m) => Number(m[1] ?? 1) === reached && Number(m[2]) === i + 1],
    ["low", /: only (\d+) of (\d+) earlier nights/, (m) => Number(m[1]) === less && Number(m[2]) === window.length],
    ["high", /won (\d+) of the (\d+) earlier nights/, (m) => Number(m[1]) === less && Number(m[2]) === window.length],
    ["lowest", /lowest winning score in (\d+) nights/, (m) => less === 0 && Number(m[1]) === window.length + 1],
    ["median", /the median .* is ([+−]\d+\.\d\d)/, (m) => m[1] === `+${mid.toFixed(2)}`],
    ["slate", /night of (\d+) games?/, (m) => Number(m[1]) === night.games.length],
    ["wins", /makes (\d+) nightly wins/, (m) => Number(m[1]) === mine],
    ["most wins", /more than anyone else/, () => mine > others],
    ["level", /level with the most/, () => mine === others],
    ["points", /took only (\d+) points?/, (m) => Number(m[1]) === first.pts],
    ["no points", /took no points/, () => first.pts === 0],
    ["season high", /season high, (\d+) games in/, (m) => Number(m[1]) === games.length && games.every((l: Line) => l.glue <= first.glue)],
  ]);
  if (!night.missing?.length && claims < 2) failures.push(`${night.date}: too few checkable claims "${text}"`);

  let rest = text;
  let events = 0;
  for (const [pattern, column] of COLUMN) {
    const m = rest.match(pattern);
    if (!m) continue;
    events++;
    checked++;
    if ((m[1] === "no" ? 0 : Number(m[1])) !== first.v[column]) failures.push(`${night.date}: ${m[0]} but data has ${first.v[column]}`);
    rest = rest.replace(m[0], "");
  }
  if (events === 0) failures.push(`${night.date}: no reason given "${text}"`);
  // the coverage window it states is the one the data has
  const since = text.match(/since (\w+ \d{4})/);
  const from = new Date(`${nights[0].date}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  if (since && since[1] !== from) failures.push(`${night.date}: window ${since[1]}`);
});

// The season names of the columns, in order.
const NAMES = [
  "steals", "recovered blocks", "offensive fouls drawn", "offensive rebounds", "threes", "free throws",
  "loose ball fouls drawn", "live-ball turnovers", "usage", "bad fouls", "offensive fouls committed",
  "missed free throws", "shots sent back", "loose ball fouls committed",
];
const careers = await readJson<CareerRow[]>(path.join(SITE, "careers.json"));
const boards = new Map<string, SeasonBoard>();
for (const s of index.seasons) boards.set(s, await readJson<SeasonBoard>(path.join(SITE, "seasons", `${s}.json`)));

// Minutes this season straight from the raw totals, and the bar they are measured against.
const going = [...boards.values()].find((b) => b.inProgress);
const totals = going && (await readJson<RawSeason>(path.join(RAW, "seasons", `${going.season}.json`)));
const seconds = new Map(totals?.players.map((p) => [p.id, p.sec]));

for (const id of index.playerIds) {
  const player = await readJson<PlayerFile>(path.join(SITE, "players", `${id}.json`));
  const text = player.verdict?.text ?? "";
  const where = `player ${id} ${player.name}`;
  if (/undefined|NaN|null|Infinity|  /.test(text) || !text.endsWith(".")) failures.push(`${where}: broken text "${text}"`);
  const season = player.seasons.at(-1);
  const sec = seconds.get(id);
  const short = going && sec !== undefined && !season?.inProgress;
  const said = verify(where, text, [
    ["standing", /Played ([\d,]+) of the ([\d,]+) minutes it takes to qualify this season/, (m) =>
      Boolean(short) && number(m[1]) === Math.floor(sec! / 60) && number(m[2]) === going!.minMinutes && number(m[1]) < number(m[2])],
  ]);
  if (short && said === 0) failures.push(`${where}: does not say how his season stands`);

  const played = nights.filter((n) => n.season === going?.season && n.players.some((l) => l.id === id));
  if (Boolean(player.latest) !== (played.length > 0 && !season?.inProgress)) failures.push(`${where}: wrong page lead`);
  if (player.latest) {
    const night = played.at(-1)!;
    const line = night.players.find((l) => l.id === id)!;
    const day = new Date(`${night.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    const n = verify(where, text, [
      ["night", /^(\d+)\w\w of (\d+) on (\w+ \d+, \d+) (at|against) (\w+)\./, (m) =>
        Number(m[1]) === line.rank && Number(m[2]) === night.players.length && m[3] === day &&
        night.games.some((g) => (m[4] === "at" ? g.home === m[5] && g.away === line.team : g.away === m[5] && g.home === line.team))],
    ]);
    if (n === 0 || player.latest !== night.date) failures.push(`${where}: latest night "${text}"`);
    for (const [verb, extreme] of [["helped", Math.max(...line.c)], ["hurt", Math.min(...line.c)]] as const) {
      const reason = text.match(new RegExp(`${verb} most by (.+?)(?:, hurt|\\. |\\.$)`, "i"))?.[1];
      if (!reason) {
        if (verb === "helped" ? extreme > 0 : extreme < 0) failures.push(`${where}: no reason that ${verb}`);
        continue;
      }
      checked++;
      const usage = reason.match(/([\d.]+)% usage/);
      const event = COLUMN.map(([pattern, column]) => ({ m: reason.match(pattern), column })).find((x) => x.m);
      const column = usage ? 8 : event?.column;
      const value = usage ? Number(usage[1]) : event?.m?.[1] === "no" ? 0 : Number(event?.m?.[1]);
      const real = column === 8 ? Number(line.v[8].toFixed(1)) : line.v[column ?? 0];
      if (column === undefined || line.c[column] !== extreme || value !== real) failures.push(`${where}: "${reason}" is not what ${verb} most`);
    }
    continue;
  }
  if (!season) {
    const best = [...player.games].sort((a, b) => b.glue - a.glue)[0];
    const n = verify(where, text, [
      ["best", /([+−]?[\d.]+) on (\w+ \d+, \d+), ([\d,]+)\w\w of (\d+)/, (m) => number(m[1]) === best.glue && number(m[3]) === best.rank && Number(m[4]) === best.of],
      ["games", /best of (\d+) games/, (m) => Number(m[1]) === player.games.length],
    ]);
    if (n === 0) failures.push(`${where}: nothing to check "${text}"`);
    continue;
  }
  const board = boards.get(season.season)!;
  const line = board.players.find((l) => l.id === id)!;
  const place = board.players.filter((l) => l.glue > line.glue).length + 1;
  const ties = board.players.filter((l) => l.glue === line.glue).length;
  const stars = board.players.filter((l) => l.v[8] >= 27);
  const n = verify(where, text, [
    ["career", /^Career GLUE of ([+−]\d+\.\d\d), ([\d,]+)\w\w of ([\d,]+) players since ([\d-]+)/, (m) => {
      const row = careers.find((c) => c.id === id);
      const total = player.seasons.filter((s) => !s.inProgress).reduce((a, s) => a + s.glue, 0);
      return (
        number(m[1]) === row?.glue && Math.abs(total - row.glue) < 0.011 && number(m[2]) === row.rank &&
        number(m[3]) === careers.length && m[4] === index.seasons.at(-1)
      );
    }],
    ["rank", /(?:^|\. )(\d+)\w\w of (\d+) (?:this season|in )/, (m) => Number(m[1]) >= place && Number(m[1]) < place + ties && Number(m[2]) === board.players.length],
    ["first", /The highest GLUE of (\d+)/, (m) => place === 1 && Number(m[1]) === board.players.length],
    ["season", / in (\d{4}-\d\d)\./, (m) => m[1] === season.season && !board.inProgress],
    ["this season", / of \d+ (?:players )?this season\./, () => board.inProgress],
    ["stars", /That is (\d+)\w\w among the (\d+) players at 27% usage or more/, (m) => Number(m[2]) === stars.length && stars[Number(m[1]) - 1].id === id],
    ["star rule", /marks down players/, () => line.glue < 0 && (line.v[8] >= 27 || player.seasons.filter((p) => p.v[8] >= 27).length >= player.seasons.length / 2)],
  ]);
  for (const [verb, extreme] of [["help", Math.max(...line.c)], ["hurt", Math.min(...line.c)]] as const) {
    const named = text.match(new RegExp(`(?:^|[.;] )([^.;]+?) ${verb}s? most`, "i"));
    if (!named) continue;
    checked++;
    const lead = named[1].split(" and ")[0].toLowerCase().replace(/^(few|low|a lack of) /, "");
    if (line.c[NAMES.indexOf(lead)] !== extreme) failures.push(`${where}: "${lead}" is not what ${verb}s most`);
  }
  if (n < 2) failures.push(`${where}: too few checkable claims "${text}"`);
}

for (const f of failures.slice(0, 40)) console.error(f);
console.log(`${checked} figures checked in ${nights.length} night and ${index.playerIds.length} player verdicts, ${failures.length} wrong`);
process.exit(failures.length ? 1 : 0);
