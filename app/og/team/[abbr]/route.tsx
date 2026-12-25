import { getTeam } from "@/lib/data";
import { teamCard } from "@/lib/ogTeam";
import { TEAMS, teamFor } from "@/lib/teams";

type Props = { params: Promise<{ abbr: string }> };

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return TEAMS.map((t) => ({ abbr: t.code }));
}

export async function GET(_: Request, { params }: Props) {
  const { abbr } = await params;
  return teamCard(teamFor(abbr)!, await getTeam(abbr));
}
