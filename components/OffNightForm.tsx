"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { FormBoard } from "@/lib/form";
import { easternDate } from "@/lib/format";
import { FormBlock } from "./FormBlock";

const never = () => () => {};
/** Days without a game before the last ones need an explanation. */
const QUIET_DAYS = 5;

/** The date in New York the day before now, as YYYY-MM-DD. */
function yesterday(): string {
  const today = new Date(`${easternDate(new Date())}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - 1);
  return today.toISOString().slice(0, 10);
}

/** The line above the date on home, which says so when the last games are not recent. */
export function HomeKicker({ latest, over }: { latest: string; over: boolean }) {
  const quiet = useSyncExternalStore(
    never,
    () => Date.parse(easternDate(new Date())) - Date.parse(latest) > QUIET_DAYS * 86_400_000,
    () => false,
  );
  if (over) return "The regular season is over. These were its last games";
  return quiet ? "No games since. These were the last ones" : "Glue guys of the night";
}

/**
 * On a morning after no games, the home page also shows who has been good lately. Only the
 * reader's clock knows, so everyone else downloads and sees nothing.
 */
export function OffNightForm({ latest, empty }: { latest: string; empty: boolean }) {
  const quiet = useSyncExternalStore(never, () => empty || latest < yesterday(), () => false);
  const [form, setForm] = useState<FormBoard | null | undefined>();

  useEffect(() => {
    if (!quiet) return;
    let here = true;
    fetch("/data/form.json")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((f: FormBoard | null) => here && setForm(f));
    return () => {
      here = false;
    };
  }, [quiet]);

  if (!quiet || form === null) return null;
  // Holds the place while the file loads, so the board below moves once and not twice.
  return <div className="off-night">{form && <FormBlock form={form} />}</div>;
}
