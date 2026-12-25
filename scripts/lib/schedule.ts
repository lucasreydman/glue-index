// The games of the next few days, for "Tonight's games" on the home page.
import path from "node:path";
import type { ScheduledGame } from "../../lib/types.ts";
import { addDays } from "./clock.ts";
import { RAW, existsSync, readJson, writeJson } from "./pbp.ts";

const FILE = path.join(RAW, "schedule.json");
const DAYS = 4;

export const loadSchedule = async () => (existsSync(FILE) ? readJson<ScheduledGame[]>(FILE) : []);

/**
 * Every write is a commit and a deploy. So the file changes along with a new night, and otherwise only
 * when it is wrong about today or tomorrow. A day that cannot be fetched keeps what is on file.
 */
export async function syncSchedule(
  fetchDay: (date: string) => Promise<ScheduledGame[]>,
  today: string,
  newNight: boolean,
): Promise<void> {
  const stored = await loadSchedule();
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(today, i));
  const days = await Promise.all(
    dates.map((date) =>
      fetchDay(date).catch((err) => {
        console.warn(`schedule for ${date}: ${err}`);
        return stored.filter((g) => g.date === date);
      }),
    ),
  );
  const fresh = days.flat();
  const soon = (games: ScheduledGame[]) => JSON.stringify(games.filter((g) => g.date === dates[0] || g.date === dates[1]));
  if (newNight ? JSON.stringify(fresh) === JSON.stringify(stored) : soon(fresh) === soon(stored)) return;
  await writeJson(FILE, fresh);
  console.log(`schedule: ${fresh.length} games from ${today}`);
}
