import { notFound } from "next/navigation";
import { card } from "@/lib/og";
import { seasonCard } from "@/lib/scorecard";
import { lineRows } from "@/lib/verdict";

type Props = { params: Promise<{ season: string; id: string }> };

// Drawn when a shared score is first previewed, then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function GET(_: Request, { params }: Props) {
  const { season, id } = await params;
  const found = await seasonCard(season, id);
  if (!found) notFound();
  const { line, kicker, place } = found;
  return card({ id: line.id, kicker, name: line.name, score: line.glue, rows: lineRows(line), foot: `${place} by GLUE` });
}
