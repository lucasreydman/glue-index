import { NextResponse, type NextRequest } from "next/server";
import scored from "@/data/site/scored.json";
import { inOrder, pairPath, readPair } from "@/lib/compare";

const pages = new Map<string, string[]>(Object.entries(scored));
const has = (key: string, id: string) => Boolean(pages.get(key)?.includes(id));

function exists(path: string): boolean {
  const [before, after] = path.split("/compare/");
  if (after === undefined) {
    const [, , key, id] = path.split("/");
    return has(key, id);
  }
  const pair = readPair(after.split("/"));
  if (!pair || !has(pair.season, pair.a) || !has(pair.bseason, pair.b)) return false;
  // A pair opens in either order, but its pictures are only drawn in one.
  return before === "" || pairPath(inOrder(pair)) === `/compare/${after}`;
}

/**
 * Sends an address nobody has a score at to one that no page has, for the ready-made 404 page. Scorecards and
 * comparisons are drawn on request, and notFound() there answers with an empty page that only scripts fill in.
 * Naming /404 itself shows the same page, but Vercel then answers 200.
 */
export function proxy(request: NextRequest) {
  if (!exists(request.nextUrl.pathname)) return NextResponse.rewrite(new URL("/not/found", request.url));
}

export const config = {
  matcher: ["/night/:date/:id", "/season/:season/:id", "/compare/:path+", "/og/compare/:path+", "/og/tall/compare/:path+"],
};
