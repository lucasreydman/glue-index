import { notFound } from "next/navigation";
import { listAt } from "@/lib/lists";
import { listCard } from "@/lib/ogList";

type Props = { params: Promise<{ season: string }> };

// Drawn when the list is first previewed, then kept until the next deploy.
export const dynamic = "force-static";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function GET(_: Request, { params }: Props) {
  const list = await listAt(["season", (await params).season, "stars"]);
  if (!list) notFound();
  return listCard(list);
}
