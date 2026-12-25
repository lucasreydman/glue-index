import type { MetadataRoute } from "next";
import { getIndex, getPlayer, getSeason, getTeams } from "@/lib/data";
import { SITE_URL } from "@/lib/meta";

/** Dates come from the games and never from the build, so the same data gives the same file. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const index = await getIndex();
  const at = (path: string, lastModified?: string | null) => ({
    url: `${SITE_URL}${path}`,
    ...(lastModified && { lastModified }),
  });

  const seasons = await Promise.all(
    index.seasons.map(async (s) => {
      const { asOf } = await getSeason(s);
      const views = [`/season/${s}`, `/season/${s}/stars`];
      if (index.valueSeasons.includes(s)) views.push(`/season/${s}/value`);
      return views.map((path) => at(path, asOf));
    }),
  );
  const players = await Promise.all(
    [...index.playerIds].sort().map(async (id) => at(`/player/${id}`, (await getPlayer(id)).games.at(-1)?.date)),
  );

  const { teams } = await getTeams();

  return [
    at("/", index.latest),
    at("/careers"),
    at("/compare"),
    at("/method"),
    at("/teams", index.latest),
    ...teams.map((t) => t.code).sort().map((code) => at(`/team/${code}`, teams.find((t) => t.code === code)!.last)),
    ...seasons.flat(),
    ...[...index.nights].reverse().map((date) => at(`/night/${date}`, date)),
    ...players,
  ];
}
