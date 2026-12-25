import type { NextConfig } from "next";

// Every page is generated from static JSON at build time, so the site needs no runtime data layer.
// The exceptions are drawn on first request and then kept: a shared scorecard or comparison, its preview
// image and a player's preview image. Each needs these files beside it.
const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/og/player/*": ["./data/site/index.json", "./data/site/players/*.json", "./assets/fonts/*.ttf"],
    "/og/night/*/*": ["./data/site/index.json", "./data/site/nights/*.json", "./assets/fonts/*.ttf"],
    "/og/season/*/*": ["./data/site/index.json", "./data/site/seasons/*.json", "./assets/fonts/*.ttf"],
    "/og/compare/*": ["./data/site/index.json", "./data/site/seasons/*.json", "./assets/fonts/*.ttf"],
    "/compare/*": ["./data/site/index.json", "./data/site/seasons/*.json"],
    "/night/*/*": ["./data/site/index.json", "./data/site/nights/*.json"],
    "/season/*/*": ["./data/site/index.json", "./data/site/seasons/*.json"],
  },
};

export default nextConfig;
