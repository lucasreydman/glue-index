// node --test scripts/test-sync.ts
// Runs the nightly job against made-up sources, in a temporary folder and on a fake clock.
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, test } from "node:test";
import type { Matchup, RawGame, RawNight, RawSeason } from "./lib/pbp.ts";
import type { ScheduledGame } from "../lib/types.ts";
import type { Slate } from "./lib/slate.ts";

// Set before the pipeline loads, so nothing here can touch data/raw.
const RAW = mkdtempSync(path.join(os.tmpdir(), "glue-sync-"));
process.env.GLUE_RAW = RAW;
const { nightly } = await import("./lib/nightly.ts");
const { syncNights } = await import("./lib/sync.ts");
const { nightPath, seasonPath, toPlayer, writeJson } = await import("./lib/pbp.ts");
const { retryDelay, eastern } = await import("./lib/clock.ts");
const { parseSchedule, parseSlate } = await import("./lib/slate.ts");
const { FIELDS, withComponents } = await import("./lib/fields.ts");

const SEASON = "2026-27";
const LAST = "2026-12-23";
const TEAMS = ["ATL", "BOS", "CHI", "DEN", "LAL", "MIA", "NYK", "PHX", "POR", "SAC"];

type Fixture = { game: RawGame; date: string };
const game = (date: string, i: number): Fixture => ({
  date,
  game: { id: `${date}-${i}`, home: TEAMS[i * 2], away: TEAMS[i * 2 + 1], homePts: 100 + i, awayPts: 90 + i },
});
const PLAYED = ["2026-12-20", "2026-12-21", "2026-12-22", LAST].flatMap((d) => [0, 1, 2, 3, 4].map((i) => game(d, i)));

/** Two players a team, all with a value in every stored field. */
function rows(games: RawGame[], drop?: string) {
  return games.flatMap((g) =>
    [[g.home, g.homePts] as const, [g.away, g.awayPts] as const].flatMap(([team, pts]) =>
      [1, 2].map((n) => {
        const row: Record<string, string | number> = {
          EntityId: `${team}${n}`, Name: `${team} ${n}`, TeamAbbreviation: team, SecondsPlayed: 1800, GamesPlayed: 1,
          Points: n === 1 ? 50 : pts - 50, Rebounds: 5, Assists: 4, Steals: 1, RecoveredBlocks: 1,
          "Offensive Fouls Drawn": 1, OffRebounds: 1, FG3M: 2, FtPoints: 3, FTA: 4, "Loose Ball Fouls Drawn": 1,
          LiveBallTurnovers: 1, Usage: 20.834999, ShootingFouls: 1, NonShootingPenaltyNonTakeFouls: 1,
          "Offensive Fouls": 1, Fg2aBlocked: 1, "Loose Ball Fouls": 1, "Charge Fouls Drawn": 1, "Charge Fouls": 1,
        };
        if (drop) delete row[drop];
        return toPlayer(row);
      }),
    ),
  );
}

/** What the stubbed sources know. Tests change it, also while the job is sleeping. */
let world: {
  now: Date;
  /** Games pbpstats lists and has rows for. */
  listed: Fixture[];
  noRows: Set<string>;
  slate: (date: string) => Slate | null;
  dropField?: string;
  totalsFail: boolean;
  upcoming: (date: string) => ScheduledGame[];
  onSleep: (count: number) => void;
};
let calls: { schedule: number; night: string[]; season: number; salaries: number; sleeps: number[]; published: string[][] };
let snapshot = "";

const files = () =>
  readdirSync(RAW, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => `${f.name}:${readFileSync(path.join(f.parentPath, f.name), "utf8")}`)
    .sort();

const played = (date: string): Matchup[] => PLAYED.filter((g) => g.date === date).map((g) => g.game);
const gamesOn = (date?: string) => world.listed.filter((g) => !date || g.date === date).map((g) => g.game);

const job = {
  schedule: async () => {
    calls.schedule++;
    const map = new Map<string, RawGame[]>();
    for (const g of world.listed) map.set(g.date, [...(map.get(g.date) ?? []), g.game]);
    return map;
  },
  totals: async (_season: string, date?: string) => {
    if (date) {
      calls.night.push(date);
      return rows(gamesOn(date), world.dropField).filter((p) => !world.noRows.has(`${date} ${p.team}`));
    }
    calls.season++;
    if (world.totalsFail) throw new Error("HTTP 502");
    const sums = new Map<string, ReturnType<typeof rows>[number]>();
    for (const p of rows(gamesOn())) {
      const sum = sums.get(p.id);
      if (!sum) sums.set(p.id, p);
      else {
        sum.gp += p.gp;
        sum.pts += p.pts;
        sum.s = sum.s!.map((x, i) => x + p.s![i]);
      }
    }
    return [...sums.values()];
  },
  slate: async (date: string) => world.slate(date),
  now: () => world.now,
  sleep: async (ms: number) => {
    if (ms < 60_000) return; // The pause between two requests
    calls.sleeps.push(ms);
    world.now = new Date(world.now.getTime() + ms);
    world.onSleep(calls.sleeps.length);
  },
  salaries: async () => {
    calls.salaries++;
    await writeJson(path.join(RAW, "salaries", `${SEASON}.json`), { fetchedAt: world.now.toISOString(), players: [] });
  },
  upcoming: async (date: string) => world.upcoming(date),
  publish: (message: string) => {
    const now = files().join("\n");
    if (now !== snapshot) calls.published.push([message, ...files().map((f) => f.split(":")[0])]);
    snapshot = now;
  },
};

const night = (date: string) => JSON.parse(readFileSync(nightPath(SEASON, date), "utf8")) as RawNight;
const resetCalls = () => {
  calls = { schedule: 0, night: [], season: 0, salaries: 0, sleeps: [], published: [] };
};

/** Starts every test with the season complete up to the 22nd. */
beforeEach(async () => {
  rmSync(RAW, { recursive: true, force: true });
  world = {
    now: new Date("2026-12-23T15:00:00Z"),
    listed: PLAYED.filter((g) => g.date < LAST),
    noRows: new Set(),
    slate: (date) => ({ final: played(date), pending: [] }),
    totalsFail: false,
    upcoming: () => [],
    onSleep: () => {},
  };
  resetCalls();
  assert.deepEqual(await nightly(job), []);
  world.now = new Date("2026-12-24T09:00:00Z"); // 4am Eastern
  world.listed = PLAYED;
  snapshot = files().join("\n");
  resetCalls();
});
after(() => rmSync(RAW, { recursive: true, force: true }));

test("a new night is stored, and the next run is a no-op that asks pbpstats nothing", async () => {
  assert.deepEqual(await nightly(job, { wait: true }), []);
  assert.equal(night(LAST).games.length, 5);
  assert.equal(night(LAST).missing, undefined);
  assert.deepEqual(calls.night, [LAST, "2026-12-21", "2026-12-22"], "the two nights before are checked for corrections");
  assert.equal(calls.published.length, 2, "the night, then the totals");
  resetCalls();
  const before = files();
  assert.deepEqual(await nightly(job, { wait: true }), []);
  assert.deepEqual(files(), before);
  assert.deepEqual([calls.schedule, calls.night.length, calls.season, calls.published.length], [0, 0, 0, 0]);
});

test("a game pbpstats has not listed is named as missing, published, and picked up on a retry", async () => {
  world.listed = PLAYED.filter((g) => g.game.id !== `${LAST}-4`);
  world.onSleep = (n) => {
    if (n === 1) assert.deepEqual(night(LAST).missing, [{ home: "POR", away: "SAC" }]);
    if (n === 2) world.listed = PLAYED;
  };
  assert.deepEqual(await nightly(job, { wait: true }), []);
  assert.deepEqual(calls.sleeps, [900_000, 900_000]);
  assert.equal(night(LAST).missing, undefined);
  assert.equal(night(LAST).games.length, 5);
  assert.equal(calls.published.filter(([m]) => m.includes("nightly")).length, 2);
});

test("a game still being played keeps the job waiting", async () => {
  world.listed = PLAYED.filter((g) => g.game.id !== `${LAST}-4`);
  world.slate = (date) =>
    date === LAST ? { final: played(date).slice(0, 4), pending: played(date).slice(4) } : { final: played(date), pending: [] };
  world.onSleep = () => {
    world.listed = PLAYED;
    world.slate = (date) => ({ final: played(date), pending: [] });
  };
  await nightly(job, { wait: true });
  assert.equal(calls.sleeps.length, 1);
  assert.equal(night(LAST).games.length, 5);
});

test("a game with one team's rows, or with points that do not add up, counts as missing", async () => {
  world.noRows.add(`${LAST} BOS`);
  await nightly(job);
  assert.deepEqual(night(LAST).missing, [{ home: "ATL", away: "BOS" }]);
  assert.ok(night(LAST).players.every((p) => p.team !== "ATL" && p.team !== "BOS"));

  const totals = async (s: string, d?: string) =>
    (await job.totals(s, d)).filter((p) => d !== LAST || p.id !== "CHI2").filter((p) => p.team !== "BOS");
  rmSync(nightPath(SEASON, LAST));
  await syncNights(SEASON, { ...job, totals });
  assert.deepEqual(night(LAST).missing?.map((g) => g.home), ["ATL", "CHI"]);
});

test("a stored night never loses a game or a player", async () => {
  await nightly(job);
  const good = files();
  world.noRows.add(`${LAST} BOS`);
  const result = await syncNights(SEASON, job, { force: true });
  assert.match(result.problems.join(), /lost BOS at ATL/);
  assert.deepEqual(files(), good);
});

test("a deleted night and a night with a player missing are both repaired", async () => {
  await nightly(job);
  const good = files();
  rmSync(nightPath(SEASON, "2026-12-20"));
  const broken = night("2026-12-21");
  await writeJson(nightPath(SEASON, "2026-12-21"), { ...broken, players: broken.players.slice(1) });
  const result = await syncNights(SEASON, job, { full: true });
  assert.deepEqual(result.written, ["2026-12-20", "2026-12-21"]);
  assert.deepEqual(files(), good);
  assert.deepEqual((await syncNights(SEASON, job, { full: true })).written, []);
});

test("without ESPN the pbpstats slate decides", async () => {
  world.slate = () => null;
  assert.deepEqual(await nightly(job, { wait: true }), []);
  assert.equal(night(LAST).games.length, 5);
  assert.equal(calls.sleeps.length, 0);
});

test("an empty pbpstats answer is a failure, changes no file and is retried", async () => {
  world.listed = [];
  const before = files();
  assert.match((await nightly(job)).join(), /lists no games/);
  assert.deepEqual(files(), before);
  world.onSleep = () => (world.listed = PLAYED);
  assert.deepEqual(await nightly(job, { wait: true }), []);
  assert.equal(night(LAST).games.length, 5);
});

test("a renamed source field fails the pull", async () => {
  world.dropField = "Loose Ball Fouls Drawn";
  assert.match((await nightly(job)).join(), /no player has "Loose Ball Fouls Drawn"/);
  assert.throws(() => night(LAST));
});

test("opening night without a charge still gets season totals", async () => {
  rmSync(RAW, { recursive: true, force: true });
  world.listed = PLAYED.filter((g) => g.date === LAST);
  world.slate = (date) => ({ final: date === LAST ? played(LAST) : [], pending: [] });
  const noCharges = async (s: string, d?: string) =>
    (await job.totals(s, d)).map((p) => ({ ...p, s: p.s!.map((x, i) => (FIELDS[i].startsWith("Charge") ? 0 : x)) }));
  assert.deepEqual(await nightly({ ...job, totals: noCharges }), []);
  const totals = JSON.parse(readFileSync(seasonPath(SEASON), "utf8")) as RawSeason;
  assert.deepEqual([totals.through, totals.games], [LAST, 5]);
});

test("a totals failure does not lose the night, and the next run catches up", async () => {
  world.totalsFail = true;
  assert.match((await nightly(job)).join(), /season totals: Error: HTTP 502/);
  assert.equal(calls.published.length, 1 + 1, "the night, then the salaries");
  assert.ok(calls.published[0].includes(`${LAST}.json`));
  const totals = () => JSON.parse(readFileSync(seasonPath(SEASON), "utf8")) as RawSeason;
  assert.equal(totals().through, "2026-12-22", "the board can still say which night it covers");
  world.totalsFail = false;
  assert.deepEqual(await nightly(job), []);
  assert.equal(totals().through, LAST);
});

test("totals that do not cover the stored nights are refused, a cut-off tail of the bench is not", async () => {
  const without = (id: string) => ({
    ...job,
    totals: async (s: string, d?: string) => (await job.totals(s, d)).filter((p) => d || p.id !== id),
  });
  const old = async (s: string, d?: string) => {
    if (d) return job.totals(s, d);
    world.listed = PLAYED.filter((g) => g.date < LAST);
    const stale = await job.totals(s);
    world.listed = PLAYED;
    return stale;
  };
  assert.match((await nightly({ ...job, totals: old })).join(), /totals are behind the stored nights/);
  assert.match((await nightly(without("ATL1"))).join(), /behind the stored nights for 1 players/);
  const capped = async (s: string, d?: string) => {
    const players = await without("ATL1").totals(s, d);
    return d ? players : [...players, ...Array.from({ length: 500 }, (_, i) => ({ ...players[0], id: `other${i}` }))];
  };
  assert.deepEqual(await nightly({ ...job, totals: capped }), []);
});

test("totals and salaries refresh weekly when nothing is played", async () => {
  await nightly(job);
  world.slate = () => ({ final: [], pending: [] });
  resetCalls();
  world.now = new Date("2026-12-30T09:00:00Z");
  await nightly(job);
  assert.deepEqual([calls.season, calls.salaries], [0, 0]);
  world.now = new Date("2026-12-31T10:00:00Z");
  await nightly(job);
  assert.deepEqual([calls.season, calls.salaries], [1, 1]);
});

const SCHEDULE = path.join(RAW, "schedule.json");
const tipOff = (date: string): ScheduledGame[] => [{ date, home: "BOS", away: "MIA", tip: `${date}T23:30:00.000Z` }];
const scheduled = () => (JSON.parse(readFileSync(SCHEDULE, "utf8")) as ScheduledGame[]).map((g) => g.date);

test("the schedule comes with a new night, and alone only when today or tomorrow changed", async () => {
  world.upcoming = tipOff;
  await nightly(job);
  assert.deepEqual(scheduled(), ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]);
  assert.equal(calls.published.length, 2, "in the same commit as the totals");

  world.slate = () => ({ final: [], pending: [] });
  for (const [now, commits, why] of [
    ["2026-12-24T18:00:00Z", 0, "an hour on, nothing is different"],
    ["2026-12-25T18:00:00Z", 0, "a quiet day is covered by the file"],
    ["2026-12-27T18:00:00Z", 1, "tomorrow is not in the file yet"],
    ["2026-12-27T19:00:00Z", 0, "and now it is"],
  ] as const) {
    resetCalls();
    world.now = new Date(now);
    await nightly(job);
    assert.equal(calls.published.length, commits, why);
  }
  world.upcoming = (date) => (date === "2026-12-28" ? [] : tipOff(date));
  await nightly(job);
  assert.equal(calls.published.length, 1, "tomorrow's game was called off");
  assert.ok(!scheduled().includes("2026-12-28"));
});

test("a schedule that cannot be fetched holds nothing up and keeps the days on file", async () => {
  world.upcoming = tipOff;
  await nightly(job);
  world.now = new Date("2026-12-25T09:00:00Z");
  world.slate = () => ({ final: [], pending: [] });
  world.upcoming = () => {
    throw new Error("HTTP 503");
  };
  const before = files();
  assert.deepEqual(await nightly(job, { wait: true }), []);
  assert.deepEqual(files(), before);
  assert.equal(calls.sleeps.length, 0);
});

test("the retry window is midnight to 9:30am Eastern on both sides of a clock change", async () => {
  const minutes = (iso: string) => {
    const ms = retryDelay(new Date(iso));
    return ms === null ? null : ms / 60_000;
  };
  // Winter, UTC-5
  assert.equal(minutes("2026-12-24T04:59:00Z"), null, "11:59pm");
  assert.equal(minutes("2026-12-24T05:00:00Z"), 15, "midnight");
  assert.equal(minutes("2026-12-24T14:20:00Z"), 10, "9:20am");
  assert.equal(minutes("2026-12-24T14:30:00Z"), null, "9:30am");
  // Summer, UTC-4
  assert.equal(minutes("2027-04-01T04:00:00Z"), 15, "midnight");
  assert.equal(minutes("2027-04-01T13:29:00Z"), 1, "9:29am");
  assert.equal(minutes("2027-04-01T13:30:00Z"), null, "9:30am");
  // Clocks go forward on 2027-03-14 and back on 2026-11-01
  assert.deepEqual(eastern(new Date("2027-03-14T06:59:00Z")), { date: "2027-03-14", minute: 119 });
  assert.deepEqual(eastern(new Date("2027-03-14T07:00:00Z")), { date: "2027-03-14", minute: 180 });
  assert.equal(minutes("2027-03-14T13:15:00Z"), 15, "9:15am, already summer time");
  assert.equal(minutes("2026-11-01T14:29:00Z"), 1, "9:29am, back on winter time");
});

test("a night that never completes stops at 9:30am, or in time for GitHub's job limit", async () => {
  world.listed = PLAYED.filter((g) => g.game.id !== `${LAST}-4`);
  world.now = new Date("2026-12-24T12:05:00Z"); // 7:05am
  assert.deepEqual(await nightly(job, { wait: true }), [], "a missing game is not an error");
  assert.equal(eastern(world.now).minute, 570);
  world.now = new Date("2026-12-24T05:05:00Z"); // 12:05am
  await nightly(job, { wait: true });
  assert.equal(eastern(world.now).minute, 275, "4:35am, and the queued run goes on");
});

test("the ESPN slate: codes, the Cup final, postponed games and surprises", () => {
  const event = (home: string, away: string, name = "STATUS_FINAL", state = "post", headline = "", type = 2) => ({
    season: { type },
    status: { type: { name, state } },
    competitions: [
      {
        notes: headline ? [{ headline }] : [],
        competitors: [
          { homeAway: "home", team: { abbreviation: home } },
          { homeAway: "away", team: { abbreviation: away } },
        ],
      },
    ],
  });
  const parse = (...events: ReturnType<typeof event>[]) => parseSlate({ events }, LAST);
  assert.deepEqual(parse(event("WSH", "GS"), event("NY", "UTAH", "STATUS_IN_PROGRESS", "in")), {
    final: [{ home: "WAS", away: "GSW" }],
    pending: [{ home: "NYK", away: "UTA" }],
  });
  const none = { final: [], pending: [] };
  assert.deepEqual(parse(event("NY", "SA", "STATUS_FINAL", "post", "NBA Cup Championship")), none);
  assert.deepEqual(parse(event("NY", "SA", "STATUS_POSTPONED")), none);
  assert.deepEqual(parse(event("NY", "SA", "STATUS_FINAL", "post", "", 1)), none);
  assert.throws(() => parse(event("NYX", "SA")), /unknown team/);
  const at = (e: ReturnType<typeof event>, date: string, timeValid = true) => ({
    ...e, date, competitions: [{ ...e.competitions[0], timeValid }],
  });
  const events = [
    at(event("NY", "SA", "STATUS_SCHEDULED", "pre"), "2026-12-24T05:00Z", false),
    at(event("WSH", "GS", "STATUS_SCHEDULED", "pre"), "2026-12-24T01:00Z"),
    at(event("BOS", "MIA"), "2026-12-24T00:30Z"),
    at(event("CHI", "ATL", "STATUS_POSTPONED"), "2026-12-24T00:30Z"),
  ];
  assert.deepEqual(parseSchedule({ events }, LAST), [
    { date: LAST, home: "BOS", away: "MIA", tip: "2026-12-24T00:30:00.000Z" },
    { date: LAST, home: "WAS", away: "GSW", tip: "2026-12-24T01:00:00.000Z" },
    { date: LAST, home: "NYK", away: "SAS" },
  ], "in order of tip-off, and no time while it is not set");
  const leagues = [{ calendarIsWhitelist: true, calendar: [`${LAST}T08:00Z`] }];
  assert.throws(() => parseSlate({ events: [], leagues }, LAST), /listed game day/);
});

test("components are worked out from the stored fields, and an old file is refused", () => {
  const [p] = rows([PLAYED[0].game]);
  const [fresh] = withComponents({ fields: JSON.parse(JSON.stringify(night("2026-12-22").fields)), players: [p] });
  assert.deepEqual(fresh.v, [1, 1, 2, 1, 2, 3, 1, 1, 20.83, 2, 2, 1, 1, 1]);
  const { s: _source, ...old } = { ...p, v: fresh.v };
  void _source;
  assert.throws(() => withComponents({ players: [old as { s?: number[] }] }), /pull it again/);
});
