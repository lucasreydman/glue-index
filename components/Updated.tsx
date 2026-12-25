"use client";

import { useSyncExternalStore } from "react";

const eastern = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });
const never = () => () => {};

/** The date in New York the day before now, as YYYY-MM-DD. */
export function yesterday(): string {
  const today = new Date(`${eastern.format(new Date())}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - 1);
  return today.toISOString().slice(0, 10);
}

/**
 * When the data was last pulled. The page is built once and cannot know what day it is
 * read on, so the reader's own clock decides whether to say that nothing newer has come in.
 */
export function Updated({ latest, at }: { latest: string; at: string }) {
  const behind = useSyncExternalStore(never, () => latest < yesterday(), () => false);
  return (
    <>
      <span className="nowrap">updated {at}</span>
      {behind && (
        <>
          {" "}
          · <span className="nowrap">no newer games in yet</span>
        </>
      )}
    </>
  );
}
