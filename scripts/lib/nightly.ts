// One nightly job: sync, publish, refresh what follows from it, and in the early morning keep at it
// until last night is complete. Every step publishes before the next one can fail.
import { eastern, retryDelay } from "./clock.ts";
import { existsSync, listJson, RAW, readJson, seasonForDate } from "./pbp.ts";
import { isStale, syncNights, syncTotals, totalsDue } from "./sync.ts";
import { syncSchedule } from "./schedule.ts";
import type { Sources } from "./sync.ts";
import type { ScheduledGame } from "../../lib/types.ts";
import type { RawSalaries } from "./salaries.ts";
import path from "node:path";

export type Job = Sources & {
  /** Pulls and stores the contracts. */
  salaries: () => Promise<void>;
  /** The games on one date that is still to come. */
  upcoming: (date: string) => Promise<ScheduledGame[]>;
  publish: (message: string) => void;
};

/** GitHub stops a job after 6 hours. The next queued run takes over from here. */
const MAX_WAIT_MS = 4.5 * 3_600_000;

/** Returns what was still wrong at the last attempt. */
export async function nightly(job: Job, { wait = false } = {}): Promise<string[]> {
  const started = job.now().getTime();
  let salariesTried = false;
  for (;;) {
    const problems: string[] = [];
    const attempt = async (what: string, step: () => Promise<void> | void) => {
      try {
        await step();
      } catch (err) {
        problems.push(`${what}: ${err}`);
      }
    };
    const { date: today } = eastern(job.now());
    const season = seasonForDate(today);
    let done = false;
    let changed = false;

    await attempt("nights", async () => {
      // The weekly refresh also compares the whole season, in case ESPN has been wrong about a day.
      const result = await syncNights(season, job, { full: (await totalsDue(season, job.now())) === "week" });
      problems.push(...result.problems);
      done = result.lastNightDone;
      changed = result.written.length > 0;
    });
    await attempt("publish", () => job.publish(`data: nightly pull ${today}`));

    await attempt("season totals", async () => {
      if (changed || (await totalsDue(season, job.now()))) await syncTotals(season, job);
    });
    if (!salariesTried && (await salariesDue(changed, job.now()))) {
      salariesTried = true;
      // Never a problem worth failing for: the last good file stays in place.
      await job.salaries().catch((err) => console.warn(`salaries: skipped, ${err}`));
    }
    // The same goes for the games to come. The night itself is already out.
    await syncSchedule(job.upcoming, today, changed).catch((err) => console.warn(`schedule: skipped, ${err}`));
    await attempt("publish", () => job.publish(`data: season totals and schedule ${today}`));

    for (const p of problems) console.warn(p);
    if (done && problems.length === 0) return [];
    const delay = wait && job.now().getTime() - started < MAX_WAIT_MS ? retryDelay(job.now()) : null;
    if (delay === null) {
      if (!done) console.warn("last night is not complete yet");
      return problems;
    }
    console.log(`${done ? "not everything worked" : "last night is not complete yet"}, next look in ${Math.round(delay / 60_000)} minutes`);
    await job.sleep(delay);
  }
}

/** At most once a day when there are new nights, otherwise once a week. */
async function salariesDue(changed: boolean, now: Date): Promise<boolean> {
  const dir = path.join(RAW, "salaries");
  const newest = (await listJson(dir)).at(-1);
  if (!newest || !existsSync(dir)) return true;
  const { fetchedAt } = await readJson<RawSalaries>(path.join(dir, newest));
  return isStale(fetchedAt, now) || (changed && eastern(new Date(fetchedAt)).date !== eastern(now).date);
}
