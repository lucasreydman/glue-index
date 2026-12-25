import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Compare } from "@/components/Compare";
import { GlueLine } from "@/components/GlueLine";
import { Page } from "@/components/Page";
import { inOrder, pairPath, pairTitle, readPair, settle } from "@/lib/compare";
import { getIndex } from "@/lib/data";
import { pageMeta } from "@/lib/meta";
import { comparison } from "@/lib/scorecard";

type Props = { params: Promise<{ pair: string[] }> };

// Made the first time a comparison is opened, then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

/** Either order opens, and both name the same address, title and image. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pair = readPair((await params).pair);
  const path = pair && pairPath(inOrder(pair));
  const found = path && (await comparison(path.split("/").slice(2)));
  if (!found) return { title: "Page not found" };
  const { a, b, inProgress } = found;
  return pageMeta({
    title: pairTitle(a, b),
    description: settle(a, b, inProgress),
    path,
    image: `/og${path}`,
  });
}

export default async function PairPage({ params }: Props) {
  const { pair } = await params;
  const found = await comparison(pair);
  if (!found) notFound();
  const { seasons } = await getIndex();
  return (
    <Page id={`compare-${pair.join("-")}`}>
      <header className="compare-head">
        <h1 className="page-title">Compare two players</h1>
        <GlueLine />
      </header>
      <Compare seasons={seasons} sent={readPair(pair)} boards={found.boards} />
    </Page>
  );
}
