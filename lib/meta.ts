import type { Metadata } from "next";

export const SITE_URL = "https://glue-index.vercel.app";
export const SITE_NAME = "GLUE Index";
/** --paper in app/globals.css, for the places a browser draws before or around the page. */
export const PAPER = "#eef1ea";
export const DESCRIPTION =
  "GLUE (Gritty, Low-Usage, Errorless) ranks NBA players by the possessions they win and the mistakes they avoid. Scored every night, every season since 2005-06.";

type PageMeta = {
  title: string;
  /** The title already names the site, so the layout should not add it again. */
  fullTitle?: boolean;
  description: string;
  /** Canonical path. Leave out only where one page answers for many addresses. */
  path?: string;
  /** Path of the 1200 by 630 preview image. */
  image?: string;
};

/**
 * Everything a search result or a link preview needs. Pages replace the layout's nested
 * fields as a whole and do not merge them, so each page states all of them here.
 */
export function pageMeta({ title, fullTitle, description, path, image = "/og" }: PageMeta): Metadata {
  const images = [{ url: image, width: 1200, height: 630, alt: title }];
  return {
    title: fullTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path, types: { "application/atom+xml": [{ url: "/feed.xml", title: SITE_NAME }] } },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", title, description, url: path, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
