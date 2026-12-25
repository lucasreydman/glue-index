"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

// Matched on the route's first segment and not the address: a 404 is one prebuilt page served at
// any address, so reading the address would light up a tab its HTML does not have.
const LINKS: { href: string; label: string; segments: (string | null)[] }[] = [
  { href: "/", label: "Nights", segments: [null, "night"] },
  { href: "/season", label: "Seasons", segments: ["season"] },
  { href: "/careers", label: "Careers", segments: ["careers", "player"] },
  { href: "/method", label: "Method", segments: ["method"] },
];

export function NavLinks({ season }: { season: string }) {
  const segment = useSelectedLayoutSegment();
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          // Straight to the latest season: going through the /season redirect costs a second navigation.
          href={l.href === "/season" ? `/season/${season}` : l.href}
          className="nav-link"
          aria-current={l.segments.includes(segment) ? "page" : undefined}
        >
          {l.label}
          {l.segments.includes(segment) && <span className="nav-underline" style={{ viewTransitionName: "nav-current" }} />}
        </Link>
      ))}
    </nav>
  );
}
