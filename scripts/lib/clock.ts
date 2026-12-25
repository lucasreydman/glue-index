// US Eastern time, where the NBA schedule lives. Everything goes through Intl, so daylight saving is handled.

const PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The Eastern date (YYYY-MM-DD) and minutes past midnight on its clock. */
export function eastern(now: Date): { date: string; minute: number } {
  const p = Object.fromEntries(PARTS.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export const RETRY_MINUTES = 15;
/** Morning readers are the point: after 9:30am the hourly schedule is enough. */
const WINDOW_END = 9 * 60 + 30;

/** How long to wait before looking again, or null outside midnight to 9:30am Eastern. */
export function retryDelay(now: Date): number | null {
  const left = WINDOW_END - eastern(now).minute;
  return left > 0 ? Math.min(RETRY_MINUTES, left) * 60_000 : null;
}
