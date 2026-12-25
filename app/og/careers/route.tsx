import { careerList } from "@/lib/lists";
import { listCard } from "@/lib/ogList";

export const dynamic = "force-static";

export async function GET() {
  return listCard(await careerList());
}
