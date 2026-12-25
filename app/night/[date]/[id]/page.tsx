import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScorecardView, scorecardMeta } from "@/components/ScorecardView";
import { nightCard } from "@/lib/scorecard";

type Props = { params: Promise<{ date: string; id: string }> };

// Made the first time a score is shared, then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { date, id } = await params;
  const card = await nightCard(date, id);
  return card ? scorecardMeta(card) : { title: "Page not found" };
}

export default async function NightCardPage({ params }: Props) {
  const { date, id } = await params;
  const card = await nightCard(date, id);
  if (!card) notFound();
  return <ScorecardView card={card} />;
}
