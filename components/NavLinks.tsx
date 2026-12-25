"use client";

import { CalendarDays, ChartNoAxesColumn, Search, Shield, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { finder } from "./finderControl";

// Matched on the route's first segment and not the address: a 404 is one prebuilt page served at
// any address, so reading the address would light up a tab its HTML does not have.
const LINKS = [
  { href: "/", label: "Nights", icon: CalendarDays, segments: [null, "night"] },
  { href: "/season", label: "Seasons", icon: ChartNoAxesColumn, segments: ["season"] },
  { href: "/teams", label: "Teams", icon: Shield, segments: ["teams", "team"] },
  { href: "/careers", label: "Careers", icon: TrendingUp, segments: ["careers"] },
  { href: "/compare", label: "Compare", icon: null, segments: ["compare"] },
  { href: "/method", label: "Method", icon: null, segments: ["method"] },
];

function useLinks(season: string) {
  const segment = useSelectedLayoutSegment();
  return LINKS.map((l) => ({
    ...l,
    // Straight to the latest season: going through the /season redirect costs a second navigation.
    href: l.href === "/season" ? `/season/${season}` : l.href,
    current: (l.segments as (string | null)[]).includes(segment),
  }));
}

/** The links in the header. On phones only Compare and Method stay here and the rest are in the tab bar. */
export function NavLinks({ season }: { season: string }) {
  return (
    <nav className="nav" aria-label="Main">
      {useLinks(season).map((l) => (
        <Link
          key={l.label}
          href={l.href}
          className={l.icon ? "nav-link nav-tabbed" : "nav-link"}
          aria-current={l.current ? "page" : undefined}
        >
          {l.label}
          {l.current && <span className="nav-underline" />}
        </Link>
      ))}
      <button
        type="button"
        className="find-button"
        aria-haspopup="dialog"
        aria-keyshortcuts="/"
        onClick={() => finder.open()}
        onPointerEnter={() => finder.load()}
        onFocus={() => finder.load()}
      >
        <Search size={16} strokeWidth={1.5} aria-hidden="true" />
        Search
        <kbd aria-hidden="true">/</kbd>
      </button>
    </nav>
  );
}

/** Phones only: the same places at the bottom of the screen, where a thumb reaches them. */
export function TabBar({ season }: { season: string }) {
  return (
    <nav className="tab-bar" aria-label="Sections">
      {useLinks(season).map(
        (l) =>
          l.icon && (
            <Link key={l.label} href={l.href} className="tab" aria-current={l.current ? "page" : undefined}>
              {l.current && <span className="tab-mark" />}
              <l.icon size={22} strokeWidth={1.5} aria-hidden="true" />
              {l.label}
            </Link>
          ),
      )}
      <button type="button" className="tab" aria-haspopup="dialog" onClick={() => finder.open()}>
        <Search size={22} strokeWidth={1.5} aria-hidden="true" />
        Search
      </button>
    </nav>
  );
}
