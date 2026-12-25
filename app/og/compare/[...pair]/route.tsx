import { notFound } from "next/navigation";
import { result } from "@/lib/compare";
import { compareCard } from "@/lib/ogCompare";
import { comparison } from "@/lib/scorecard";

type Props = { params: Promise<{ pair: string[] }> };

// Drawn when a shared comparison is first previewed, then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function GET(_: Request, { params }: Props) {
  const found = await comparison((await params).pair);
  if (!found) notFound();
  const { a, b, inProgress } = found;
  return compareCard(a, b, result(a, b, inProgress));
}
