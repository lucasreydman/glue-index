import { getTeams } from "@/lib/data";
import { plainCard } from "@/lib/og";

export const dynamic = "force-static";

export async function GET() {
  const { season, inProgress } = await getTeams();
  return plainCard("Who holds your team together?", `The best glue guy on all 30 teams, ${season}${inProgress ? " so far" : ""}`);
}
