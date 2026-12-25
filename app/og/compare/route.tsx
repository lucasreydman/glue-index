import { openingPair } from "@/lib/compare";
import { getIndex, getSeason } from "@/lib/data";
import { compareCard } from "@/lib/ogCompare";

export const dynamic = "force-static";

/** The pair /compare opens with: the season's leading scorer against its first in GLUE. */
export async function GET() {
  const { seasons } = await getIndex();
  const { season, players } = await getSeason(seasons[0]);
  const [a, b] = openingPair(players);
  return compareCard({ ...a, season }, { ...b, season }, "Compare any two players. See where the gap comes from");
}
