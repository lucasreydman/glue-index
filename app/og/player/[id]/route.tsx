import { notFound } from "next/navigation";
import { getIndex } from "@/lib/data";
import { card, plainCard } from "@/lib/og";
import { latestCard } from "@/lib/scorecard";
import { lineRows } from "@/lib/verdict";

type Props = { params: Promise<{ id: string }> };

// Over a thousand images would slow every daily build. Each one is drawn the first time it
// is asked for and then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

/** The score the player's page leads with. */
export async function GET(_: Request, { params }: Props) {
  const { id } = await params;
  const { names } = await getIndex();
  if (!Object.hasOwn(names, id)) notFound();
  const found = await latestCard(id);
  if (!found) return plainCard(names[id], "NBA player on GLUE Index");
  const { line, kicker, place } = found;
  return card({ id, kicker, name: line.name, score: line.glue, rows: lineRows(line), foot: `${place} by GLUE` });
}
