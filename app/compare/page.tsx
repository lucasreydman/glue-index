import type { Metadata } from "next";
import { Suspense } from "react";
import { Compare, CompareSkeleton } from "@/components/Compare";
import { GlueLine } from "@/components/GlueLine";
import { Page } from "@/components/Page";
import { COMPARE_TITLE } from "@/lib/compare";
import { getIndex } from "@/lib/data";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const { careerSeasons } = await getIndex();
  return pageMeta({
    title: COMPARE_TITLE,
    description: `Pick any two qualified players since ${careerSeasons.first} and see which steals, turnovers, fouls and usage put one ahead of the other. Every row adds up to the gap.`,
    path: "/compare",
    image: "/og/compare",
  });
}

export default async function ComparePage() {
  const { seasons } = await getIndex();
  return (
    <Page id="compare">
      <header className="compare-head">
        <h1 className="page-title">Compare two players</h1>
        <GlueLine />
      </header>
      <noscript>
        <style>{".compare-wait { display: none }"}</style>
        <p className="empty">This page needs JavaScript. Every player page has the full ledger without it.</p>
      </noscript>
      {/* the pair is in the address, which only the browser knows */}
      <Suspense fallback={<CompareSkeleton />}>
        <Compare seasons={seasons} />
      </Suspense>
    </Page>
  );
}
