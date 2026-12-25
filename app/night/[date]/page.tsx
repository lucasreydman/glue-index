import type { Metadata } from "next";
import { NightView } from "@/components/NightView";
import { getIndex, getNight } from "@/lib/data";
import { pageMeta } from "@/lib/meta";
import { nightTitle } from "@/lib/verdict";

type Props = { params: Promise<{ date: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const index = await getIndex();
  return index.nights.map((date) => ({ date }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { date } = await params;
  const night = await getNight(date);
  return pageMeta({
    title: nightTitle(night),
    description: night.verdict?.text ?? "",
    path: `/night/${date}`,
    image: `/og/night/${date}`,
  });
}

export default async function NightPage({ params }: Props) {
  const { date } = await params;
  return <NightView date={date} />;
}
