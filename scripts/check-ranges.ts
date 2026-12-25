// Backtests the rank ranges and records the result in data/rank-check.json (about a minute).
// Run it after scripts/build-data.ts, by hand: once a season has finished, or when the formula changes.
import path from "node:path";
import type { SeasonBoard } from "../lib/types.ts";
import { RAW, ROOT, listDirs, listJson, readJson, writeJson } from "./lib/pbp.ts";
import type { RawNight, ScorableNight } from "./lib/pbp.ts";
import { withComponents } from "./lib/fields.ts";
import { checkRanges } from "./lib/settled.ts";

const boardDir = path.join(ROOT, "data", "site", "seasons");
const boards: SeasonBoard[] = [];
for (const f of (await listJson(boardDir)).reverse()) boards.push(await readJson(path.join(boardDir, f)));

const nights: ScorableNight[] = [];
for (const season of await listDirs(path.join(RAW, "nights"))) {
  const dir = path.join(RAW, "nights", season);
  for (const f of await listJson(dir)) {
    const night = await readJson<RawNight>(path.join(dir, f));
    nights.push({ ...night, players: withComponents(night) });
  }
}

const check = checkRanges(boards, nights);
await writeJson(path.join(ROOT, "data", "rank-check.json"), check);
console.log(check);
