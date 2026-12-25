"use client";

import { Check, Share2 } from "lucide-react";
import { useEffect, useState } from "react";

type Props = { path: string; text: string };

/** Hands a dated link to the device's share sheet, or copies it where there is none. */
export function ShareButton({ path, text }: Props) {
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(""), 2500);
    return () => window.clearTimeout(timer);
  }, [note]);

  const share = async () => {
    const url = new URL(path, window.location.origin).href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text, url });
        return;
      } catch (err) {
        // The reader closed the sheet: nothing to do. Anything else falls through to copying.
        if ((err as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setNote("Link copied");
    } catch {
      setNote("Could not copy");
    }
  };

  return (
    <button type="button" className="action" onClick={share}>
      {note === "Link copied" ? (
        <Check size={16} strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Share2 size={16} strokeWidth={1.5} aria-hidden="true" />
      )}
      <span aria-live="polite">{note || "Share"}</span>
    </button>
  );
}
