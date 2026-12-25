import { NextResponse, type NextRequest } from "next/server";
import scored from "@/data/site/scored.json";

const pages = new Map<string, string[]>(Object.entries(scored));

/**
 * Sends an address nobody has a score at to the ready-made 404 page. Scorecards are drawn on request,
 * and notFound() there answers with an empty page that only scripts fill in.
 */
export function proxy(request: NextRequest) {
  const [, , key, id] = request.nextUrl.pathname.split("/");
  if (!pages.get(key)?.includes(id)) return NextResponse.rewrite(new URL("/404", request.url));
}

export const config = { matcher: ["/night/:date/:id", "/season/:season/:id"] };
