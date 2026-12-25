// Lists the players the NBA has no photo of, so the site can draw something better than a grey outline.
// The image server answers those with the same outline and a 200, so its size is what gives it away.
//
//   node scripts/faces.ts     rewrites lib/no-photo.json (about 15 seconds)
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { faceUrl } from "../lib/teams.ts";
import type { SiteIndex } from "../lib/types.ts";
import { ROOT, readJson } from "./lib/pbp.ts";

const { playerIds } = await readJson<SiteIndex>(path.join(ROOT, "data", "site", "index.json"));

async function size(id: string): Promise<number> {
  const res = await fetch(faceUrl(id), { method: "HEAD", signal: AbortSignal.timeout(10_000) });
  const bytes = Number(res.headers.get("content-length"));
  if (!res.ok || !bytes) throw new Error(`${id}: ${res.status}, no size`);
  return bytes;
}

// An id nobody has: whatever comes back is the outline.
const outline = await size("999999999");
const missing: string[] = [];
const queue = [...playerIds];
await Promise.all(
  Array.from({ length: 12 }, async () => {
    for (let id; (id = queue.pop()); ) if ((await size(id)) === outline) missing.push(id);
  }),
);
missing.sort((a, b) => Number(a) - Number(b));
await writeFile(path.join(ROOT, "lib", "no-photo.json"), `${JSON.stringify(missing)}\n`);
console.log(`${missing.length} of ${playerIds.length} players have no photo`);
