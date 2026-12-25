"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { hydration } from "@/lib/hydrated";

/** Fired by controls that navigate without a link, such as the night and season selects. */
export const NAVIGATE_EVENT = "glue:navigate";

/**
 * A thin line along the bottom of the header that starts the instant a navigation
 * is requested and completes when the new page is on screen. It answers every click
 * immediately, even when the destination takes a moment to arrive.
 */
export function NavProgress() {
  const pathname = usePathname();
  const bar = useRef<HTMLDivElement>(null);
  const landed = useRef(pathname);

  // Runs before the new page's own effects, because the header comes first in the tree.
  useLayoutEffect(() => {
    if (pathname === landed.current) return;
    hydration.done = true;
    document.documentElement.dataset.navigated = "";
  }, [pathname]);

  useEffect(() => {
    const start = () => {
      if (bar.current) bar.current.dataset.state = "loading";
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest("a");
      if (!link || link.target || link.origin !== window.location.origin) return;
      if (link.pathname === window.location.pathname) return;
      start();
    };
    // Capture: a Next link has already called preventDefault by the time the click bubbles up here.
    document.addEventListener("click", onClick, true);
    window.addEventListener(NAVIGATE_EVENT, start);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(NAVIGATE_EVENT, start);
    };
  }, []);

  // The path changing means the new page has committed.
  useEffect(() => {
    const el = bar.current;
    if (!el || el.dataset.state !== "loading") return;
    el.dataset.state = "done";
    const timer = window.setTimeout(() => {
      el.dataset.state = "idle";
    }, 400);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return <div ref={bar} className="nav-progress" data-state="idle" aria-hidden="true" />;
}
