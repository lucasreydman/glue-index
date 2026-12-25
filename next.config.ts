import type { NextConfig } from "next";

// Every page is generated from static JSON at build time, so the site needs no runtime data layer.
// The one exception is a player's preview image, drawn on first request: it needs these files beside it.
const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/og/player/*": ["./data/site/index.json", "./data/site/players/*.json", "./assets/fonts/*.ttf"],
  },
};

export default nextConfig;
