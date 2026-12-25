"use client";

import { Check, Image as Picture, Link2, Share2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Props = {
  /** The page to send. Its picture is drawn at /og/tall and then this address. */
  path: string;
  text: string;
};

/** How long a tap waits for a picture on its way. A phone refuses to share long after the tap. */
const PATIENCE = 1000;
/** How long the button stays on screen before its picture is fetched ahead of the tap. */
const DWELL = 1000;

const canSendFiles = () => typeof navigator.canShare === "function";
const wait = (ms: number) => new Promise<null>((done) => window.setTimeout(done, ms, null));

/** Sends a page's picture and address: through the share sheet on a phone, by the clipboard on a desktop. */
export function ShareButton({ path, text }: Props) {
  const [note, setNote] = useState<{ on: "sheet" | "link" | "image"; text: string } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const kept = useRef<{ path: string; file: Promise<File> } | null>(null);

  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(null), 2500);
    return () => window.clearTimeout(timer);
  }, [note]);

  /** Fetched once for each address. A failed one is forgotten, so it can be tried again. */
  const picture = useCallback(() => {
    if (kept.current?.path === path) return kept.current.file;
    const file = fetch(`/og/tall${path}`).then(async (r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return new File([await r.blob()], "glue-index.png", { type: "image/png" });
    });
    const mine = { path, file };
    kept.current = mine;
    file.catch(() => {
      if (kept.current === mine) kept.current = null;
    });
    return file;
  }, [path]);

  const early = () => void picture().catch(() => {});

  // On a phone, somebody who scrolled to the button and stopped there may be about to press it.
  useEffect(() => {
    if (!button.current || !window.matchMedia("(pointer: coarse)").matches || !canSendFiles()) return;
    let timer = 0;
    const watch = new IntersectionObserver(([seen]) => {
      window.clearTimeout(timer);
      if (seen.isIntersecting && window.scrollY > 0) timer = window.setTimeout(() => picture().catch(() => {}), DWELL);
    });
    watch.observe(button.current);
    return () => {
      window.clearTimeout(timer);
      watch.disconnect();
    };
  }, [picture]);

  const address = () => new URL(path, window.location.origin).href;

  const copyLink = async (on: "sheet" | "link") => {
    try {
      await navigator.clipboard.writeText(`${text}\n${address()}`);
      setNote({ on, text: "Link copied" });
    } catch {
      setNote({ on, text: "Could not copy" });
    }
  };

  const share = async () => {
    if (typeof navigator.share !== "function") return copyLink("sheet");
    const file = canSendFiles() ? await Promise.race([picture().catch(() => null), wait(PATIENCE)]) : null;
    // The address goes in the text: some apps drop a separate one when there is a file.
    const withPicture = file && { files: [file], text: `${text}\n${address()}` };
    try {
      await navigator.share(withPicture && navigator.canShare(withPicture) ? withPicture : { text, url: address() });
    } catch (err) {
      // The reader closed the sheet: nothing to do. Anything else falls through to copying.
      if ((err as Error).name !== "AbortError") await copyLink("sheet");
    }
  };

  const copyImage = async () => {
    try {
      // Handed over unfinished, because the browser only allows this during the click.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": picture() })]);
      setNote({ on: "image", text: "Image copied" });
    } catch {
      setNote({ on: "image", text: "Could not copy" });
    }
  };

  const face = (on: "sheet" | "link" | "image", label: string, Icon: typeof Check) => {
    const said = note?.on === on ? note.text : null;
    const Shown = said?.endsWith("copied") ? Check : Icon;
    return (
      <>
        <Shown size={16} strokeWidth={1.5} aria-hidden="true" />
        <span aria-live="polite">{said ?? label}</span>
      </>
    );
  };

  return (
    <>
      <button ref={button} type="button" className="action share-sheet" onPointerDown={early} onFocus={early} onClick={share}>
        {face("sheet", "Share", Share2)}
      </button>
      <button type="button" className="action share-copy" onClick={() => copyLink("link")}>
        {face("link", "Copy link", Link2)}
      </button>
      <button type="button" className="action share-copy" onPointerDown={early} onFocus={early} onClick={copyImage}>
        {face("image", "Copy image", Picture)}
      </button>
    </>
  );
}
