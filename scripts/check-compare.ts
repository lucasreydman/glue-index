// Checks that a comparison adds up, and recomputes the last-10-games table from the public night files.
//   node scripts/build-data.ts && node scripts/check-compare.ts
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { type Compared, bridge, inOrder, pairPath, readPair, settle } from "../lib/compare.ts";
import { signed } from "../lib/format.ts";
import type { FormBoard } from "../lib/form.ts";
import type { Night, SeasonBoard } from "../lib/types.ts";

const DIR = path.join(import.meta.dirname, "..", "public", "data");
const read = async <T>(file: string) => JSON.parse(await readFile(path.join(DIR, file), "utf8")) as T;
const files = await readdir(DIR);
let failures = 0;
const check = (ok: boolean, what: string) => {
  if (ok) return;
  failures++;
  console.log(`FAIL ${what}`);
};
/** A figure as the page prints it, back to hundredths. */
const printed = (x: number) => Math.round(Number(signed(x).replace("−", "-")) * 100);

const boards = await Promise.all(files.filter((f) => f.startsWith("season-")).map((f) => read<SeasonBoard>(f)));
const lines: Compared[] = boards.flatMap((b) => b.players.map((l) => ({ ...l, season: b.season })));
const latest = lines.filter((l) => l.season === boards.at(-1)!.season);
const pick = (from: Compared[]) => from[Math.floor(Math.random() * from.length)];

const PAIRS = 5000;
let largest = 0;
for (let n = 0; n < PAIRS; n++) {
  // half from one season, half from any two
  const from = n % 2 ? lines : latest;
  const [a, b] = [pick(from), pick(from)];
  if (a.id === b.id && a.season === b.season) continue;
  const { gap, main, rest, restGap, rounding } = bridge(a, b);
  const total = (steps: { gap: number }[]) => steps.reduce((t, s) => t + printed(s.gap / 100), 0);
  const who = `${a.name} ${a.season} to ${b.name} ${b.season}`;
  check(printed(b.glue) - printed(a.glue) === gap, `${who}: gap`);
  check(total(main) + printed(restGap / 100) === gap, `${who}: folded rows`);
  check(total(main) + total(rest) + printed(rounding / 100) === gap, `${who}: all rows`);
  largest = Math.max(largest, Math.abs(rounding));
  const pair = { a: a.id, b: b.id, season: a.season, bseason: b.season };
  const swapped = { a: b.id, b: a.id, season: b.season, bseason: a.season };
  check(JSON.stringify(readPair(pairPath(pair).split("/").slice(2))) === JSON.stringify(pair), `${who}: address`);
  check(pairPath(inOrder(pair)) === pairPath(inOrder(swapped)), `${who}: one address for both orders`);
  const text = settle(a, b, false);
  const ahead = gap >= 0 ? b : a;
  check(text.includes(ahead.name) && !/undefined|NaN|\u2014/.test(text), `${who}: ${text}`);
  if (n < 12) console.log(`  ${text}`);
}
console.log(`${PAIRS} random pairs, largest rounding row ${largest / 100}`);

const form = await read<FormBoard | null>("form.json");
if (form) {
  const nights = await Promise.all(files.filter((f) => /^glue-\d/.test(f)).sort().map((f) => read<Night>(f)));
  for (const row of form.rows) {
    const scores = nights
      .filter((n) => n.season === form.season)
      .flatMap((n) => n.players.filter((l) => l.id === row.id).map((l) => ({ date: n.date, glue: l.glue })));
    const mean = (xs: { glue: number }[]) => xs.reduce((t, x) => t + x.glue, 0) / xs.length;
    check(Math.abs(mean(scores.slice(-10)) - row.avg) < 0.006, `${row.name}: last ten`);
    check((boards.find((b) => b.season === form.season)?.players.find((l) => l.id === row.id)?.rank ?? null) === row.rank, `${row.name}: season rank`);
    check(row.bars.every((b, i) => scores.slice(-10)[i].date === b.date && scores.slice(-10)[i].glue === b.glue), `${row.name}: bars`);
  }
  console.log(`last 10 games: ${form.rows.length} rows recomputed`);
}
console.log(failures ? `${failures} failures` : "all good");
process.exitCode = failures ? 1 : 0;
