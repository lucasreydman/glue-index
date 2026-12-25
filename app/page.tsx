import type { Metadata } from "next";
import { NightView } from "@/components/NightView";
import { getIndex, getNight } from "@/lib/data";
import { mediumDate } from "@/lib/format";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const { latest } = await getIndex();
  const night = await getNight(latest);
  return pageMeta({
    title: "GLUE Index: the NBA glue guy of every night",
    fullTitle: true,
    description: `NBA players ranked by possessions won and mistakes avoided. ${mediumDate(latest)}: ${night.verdict?.text ?? ""}`,
    path: "/",
    image: `/og/night/${latest}`,
  });
}

export default async function Home() {
  const index = await getIndex();
  return <NightView date={index.latest} home />;
}
