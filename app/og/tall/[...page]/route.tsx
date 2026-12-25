import { notFound } from "next/navigation";
import { result } from "@/lib/compare";
import { listAt } from "@/lib/lists";
import { compareCard } from "@/lib/ogCompare";
import { listCard } from "@/lib/ogList";
import { scoreCard } from "@/lib/ogScore";
import { comparison, latestCard, nightCard, seasonCard } from "@/lib/scorecard";

type Props = { params: Promise<{ page: string[] }> };

// The picture Share sends for a page: /og/tall and then the page's own address.
// Drawn when somebody first shares it, then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

async function draw(page: string[]): Promise<Response | null> {
  const [kind, key, id] = page;
  const path = `/${page.join("/")}`;
  if (kind === "compare") {
    const found = await comparison(page.slice(1));
    return found && compareCard(found.a, found.b, result(found.a, found.b, found.inProgress), path);
  }
  const list = await listAt(page);
  if (list) return listCard(list, path);
  const card =
    kind === "player" && page.length === 2
      ? await latestCard(key)
      : page.length !== 3
        ? null
        : kind === "night"
          ? await nightCard(key, id)
          : kind === "season"
            ? await seasonCard(key, id)
            : null;
  return card && scoreCard(card, path);
}

export async function GET(_: Request, { params }: Props) {
  return (await draw((await params).page)) ?? notFound();
}
