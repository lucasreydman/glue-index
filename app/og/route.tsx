import { getIndex } from "@/lib/data";
import { monthLabel } from "@/lib/format";
import { plainCard } from "@/lib/og";

export const dynamic = "force-static";

export async function GET() {
  const index = await getIndex();
  return plainCard(
    "NBA glue guys, ranked",
    `Possessions won and mistakes avoided. Every night since ${monthLabel(index.nights[0].slice(0, 7))}, every season since ${index.careerSeasons.first}`,
  );
}
