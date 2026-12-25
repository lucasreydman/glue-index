"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const AWAY = 30 * 60 * 1000;

/**
 * An app opened from the home screen comes back exactly as it was left, with no reload button.
 * After half an hour away the page is asked for again, so nobody reads an old night as the latest.
 */
export function FreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let left = 0;
    const onChange = () => {
      if (document.hidden) left = Date.now();
      else if (left && Date.now() - left > AWAY) router.refresh();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [router]);
  return null;
}
