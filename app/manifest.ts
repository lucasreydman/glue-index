import type { MetadataRoute } from "next";
import { DESCRIPTION, PAPER, SITE_NAME } from "@/lib/meta";

/** For adding the site to a home screen. The icons are the mark in app/icon.svg, drawn once as PNG. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: "GLUE",
    description: DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: PAPER,
    theme_color: PAPER,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
