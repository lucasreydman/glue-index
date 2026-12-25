"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { FormBoard } from "@/lib/form";
import { FormBlock } from "./FormBlock";
import { yesterday } from "./Updated";

const never = () => () => {};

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
