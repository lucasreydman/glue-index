// Pulls raw data into data/raw. Scoring happens in build-data.ts.
//
//   node scripts/fetch.ts nightly                 bring the current season up to date; exits early if it is
//        --wait                                   until 9:30am Eastern, retry while last night is incomplete
//        --publish                                commit and push whatever arrives (the workflow uses both)
//   node scripts/fetch.ts sync 2025-26            repair any night of a season: missing, partial or different
//        --force                                  pull every night again (one slow request per date)
//   node scripts/fetch.ts seasons 2005-06 2026-27 season totals for a range of seasons
//   node scripts/fetch.ts salaries                current contracts (best-effort)
//   node scripts/fetch.ts schedule                games of the next few days (best-effort)
import { eastern } from "./lib/clock.ts";
import { nightly } from "./lib/nightly.ts";
import { fetchSchedule, fetchTotals, seasonForDate, sleep, writeJson } from "./lib/pbp.ts";
import { publish } from "./lib/publish.ts";
import { fetchSalaries, salaryPath } from "./lib/salaries.ts";
import { syncSchedule } from "./lib/schedule.ts";
import { fetchScheduled, fetchSlate } from "./lib/slate.ts";
import { syncNights, syncTotals } from "./lib/sync.ts";
import type { Sources } from "./lib/sync.ts";

const PAUSE_MS = 1500;

const sources: Sources = {
  schedule: fetchSchedule,
  totals: fetchTotals,
  slate: fetchSlate,
  now: () => new Date(),
  sleep,
};

async function pullSalaries() {
  const salaries = await fetchSalaries();
  await writeJson(salaryPath(salaries.season), salaries);
  console.log(`salaries ${salaries.season}: ${salaries.players.length} contracts`);
}

function seasonRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
    out.push(`${y}-${String((y + 1) % 100).padStart(2, "0")}`);
  }
  return out;
}

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const [command, a, b] = args.filter((x) => !x.startsWith("--"));
let problems: string[] = [];

if (command === "nightly") {
  // Publishing resets a conflicting checkout, which is fine on a runner and not on anyone's laptop.
  if (flag("publish") && !process.env.GITHUB_ACTIONS) throw new Error("--publish is for the workflow only");
  const job = { ...sources, salaries: pullSalaries, upcoming: fetchScheduled, publish: flag("publish") ? publish : () => {} };
  problems = await nightly(job, { wait: flag("wait") });
} else if (command === "sync") {
  const season = a ?? seasonForDate(eastern(new Date()).date);
  const result = await syncNights(season, sources, { full: true, force: flag("force") });
  problems = result.problems;
  console.log(`${season}: ${result.written.length} nights written`);
  if (result.written.length > 0) await syncTotals(season, sources);
} else if (command === "salaries") {
  await pullSalaries();
} else if (command === "schedule") {
  await syncSchedule(fetchScheduled, eastern(new Date()).date, true);
} else if (command === "seasons" && a) {
  for (const season of seasonRange(a, b ?? a)) {
    await syncTotals(season, sources);
    await sleep(PAUSE_MS);
  }
} else {
  console.error("usage: fetch.ts nightly [--wait] [--publish] | sync [season] [--force] | seasons <from> [to] | salaries | schedule");
  process.exit(1);
}

// A red run is the only alarm there is, so anything that went wrong ends in one.
for (const p of problems) console.error(process.env.GITHUB_ACTIONS ? `::error::${p.replaceAll("\n", " ")}` : p);
if (problems.length > 0) process.exitCode = 1;
