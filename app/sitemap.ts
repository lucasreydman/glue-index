import type { MetadataRoute } from "next";
import { getIndex, getPlayer, getSeason } from "@/lib/data";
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

  return [
    at("/", index.latest),
    at("/careers"),
    at("/compare"),
    at("/method"),
    ...seasons.flat(),
    ...[...index.nights].reverse().map((date) => at(`/night/${date}`, date)),
    ...players,
  ];
}
