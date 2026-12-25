import type { Metadata } from "next";
import { Page } from "@/components/Page";
import { CareerTable } from "@/components/CareerTable";
import { getCareers, getIndex } from "@/lib/data";
import { count, signed } from "@/lib/format";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const [careers, index] = await Promise.all([getCareers(), getIndex()]);
  const [first, second] = careers;
  return pageMeta({
    title: "NBA career GLUE leaders",
    description: `${count(careers.length)} players ranked by career GLUE since ${index.careerSeasons.first}. ${first.name} leads at ${signed(first.glue)}, then ${second.name} at ${signed(second.glue)}.`,
    path: "/careers",
  });
}

export default async function CareersPage() {
  const [careers, index] = await Promise.all([getCareers(), getIndex()]);
  const { first, last } = index.careerSeasons;

  return (
    <Page id="careers">
      <header className="page-head">
        <div>
          <p className="meta">Career leaderboard</p>
          <h1 className="page-title">
            Careers <span className="page-title-dim">since {first}</span>
          </h1>
          <p className="page-sub">
            {count(careers.length)} players · the sum of every completed, qualified season from {first} to {last}.
            Play-by-play did not track fouls drawn before {first}, so earlier seasons cannot be scored
          </p>
        </div>
      </header>
      <CareerTable rows={careers} />
    </Page>
  );
}
