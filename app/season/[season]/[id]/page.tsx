import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScorecardView, scorecardMeta } from "@/components/ScorecardView";
import { seasonCard } from "@/lib/scorecard";

type Props = { params: Promise<{ season: string; id: string }> };

// Made the first time a score is shared, then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { season, id } = await params;
  const card = await seasonCard(season, id);
  return card ? scorecardMeta(card) : { title: "Page not found" };
}

export default async function SeasonCardPage({ params }: Props) {
  const { season, id } = await params;
  const card = await seasonCard(season, id);
  if (!card) notFound();
  return <ScorecardView card={card} />;
}
