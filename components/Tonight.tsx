import { getIndex, getSchedule, getTeams } from "@/lib/data";
import { easternDate } from "@/lib/format";
import { TonightList, type Day } from "./TonightList";

/** Before 5pm in New York it is not a night yet. */
const EVENING = 17;
const easternHour = (tip: string) =>
  Number(new Date(tip).toLocaleTimeString("en-US", { hour: "2-digit", hourCycle: "h23", timeZone: "America/New_York" }));

/** The games of the reader's day, with each team's best player of the season so far. */
export async function Tonight() {
  const [schedule, teams, { generatedAt }] = await Promise.all([getSchedule(), getTeams(), getIndex()]);
  // Until the new season has a board, the leaders on file are last season's.
  const leaders = new Map(teams.inProgress ? teams.teams.map((t) => [t.code, t.best]) : []);
  const side = (code: string) => {
    const best = leaders.get(code);
    return { code, best: best ? { id: best.id, name: best.name, glue: best.glue } : null };
  };
  const dates = [...new Set(schedule.map((g) => g.date))].filter((d) => d >= easternDate(generatedAt));
  if (dates.length === 0) return null;

  const days = dates.map((date): Day => {
    const games = schedule.filter((g) => g.date === date);
    const early = games.some((g) => g.tip && easternHour(g.tip) < EVENING);
    return {
      date,
      title: `${early ? "Today" : "Tonight"}’s games${teams.inProgress ? " and each team’s season leader" : ""}`,
      games: games.map((g) => ({ away: side(g.away), home: side(g.home), tip: g.tip })),
    };
  });
  return <TonightList days={days} />;
}
