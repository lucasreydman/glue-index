"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * A player's name in a long table. It loads the player's page once the reader shows
 * interest (hover, touch or focus). Loading every row on sight cost megabytes per scroll.
 */
export function PlayerLink({ id, children }: { id: string; children: React.ReactNode }) {
  const [near, setNear] = useState(false);
  const show = () => setNear(true);
  return (
    <Link
      href={`/player/${id}`}
      prefetch={near ? null : false}
      onMouseEnter={show}
      onTouchStart={show}
      onFocus={show}
    >
      {children}
    </Link>
  );
}
