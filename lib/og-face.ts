// Headshots for the preview images. A picture is a bonus: anything slow or wrong means drawing without it.
import noPhoto from "./no-photo.json";
import { type FaceSize, faceUrl } from "./teams";

const TIMEOUT = 2500;
/** After this many failures in a row the server is taken to be down, so a build stops asking. */
const GIVE_UP = 3;
const PNG = 0x89504e47;

const kept = new Map<string, Promise<string | null>>();
let failures = 0;

async function load(id: string, size: FaceSize): Promise<string | null> {
  if (failures >= GIVE_UP) return null;
  try {
    // Next keeps fetched files between builds. The month in the address renews them: photos change with trades.
    const month = new Date().toISOString().slice(0, 7);
    const res = await fetch(`${faceUrl(id, size)}?m=${month}`, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) throw new Error(String(res.status));
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length < 1000 || bytes.readUInt32BE(0) !== PNG) throw new Error("not a picture");
    failures = 0;
    return `data:image/png;base64,${bytes.toString("base64")}`;
  } catch {
    failures++;
    return null;
  }
}

/** A player's photo as a data address, or null. Each one is fetched once per process. */
export function ogFace(id: string, size: FaceSize = "520x380"): Promise<string | null> {
  if (noPhoto.includes(id)) return Promise.resolve(null);
  const key = `${id} ${size}`;
  let face = kept.get(key);
  if (!face) kept.set(key, (face = load(id, size)));
  return face;
}
