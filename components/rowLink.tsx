"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useLayoutEffect } from "react";

/** What a table's address can carry: the open player, and the home team of the one game shown. */
export type RowLink = { p: string | null; game: string | null };

const OPEN_EVENT = "glue:open-row";

/**
 * Rewrites this page's address in place, keeping what the table saved on the history entry.
 * A null value takes the parameter away.
 */
export function writeLink(change: Partial<RowLink>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(change)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href === window.location.href) return;
  const state = { ...window.history.state };
  if ("game" in change && url.searchParams.get("game") !== new URLSearchParams(window.location.search).get("game")) {
    // Without its marker Next takes note of the new address, so that following a link to
    // the same game again counts as a change. That costs a view transition, during which
    // React ignores clicks, so opening and closing rows goes past the router.
    delete state.__NA;
    delete state.__PRIVATE_NEXTJS_INTERNALS_TREE;
  }
  window.history.replaceState(state, "", url);
}

function Watch({ onChange }: { onChange: (link: RowLink) => void }) {
  const params = useSearchParams();
  const read = useEffectEvent(onChange);
  useLayoutEffect(() => {
    // The live address: the router does not hear about rows opened by hand.
    const now = new URLSearchParams(window.location.search);
    read({ p: now.get("p"), game: now.get("game") });
  }, [params]);
  return null;
}

/**
 * Reports the address on arrival and whenever it changes. The query is only known in the
 * browser, so this sits in its own boundary and the table around it stays in the static HTML.
 */
export function LinkWatch({ onChange }: { onChange: (link: RowLink) => void }) {
  return (
    <Suspense fallback={null}>
      <Watch onChange={onChange} />
    </Suspense>
  );
}

/** Runs when a RowJump elsewhere on the page asks for a player's row. */
export function useRowJump(onJump: (id: string) => void) {
  const jump = useEffectEvent(onJump);
  useEffect(() => {
    const listen = (e: Event) => jump((e as CustomEvent<string>).detail);
    window.addEventListener(OPEN_EVENT, listen);
    return () => window.removeEventListener(OPEN_EVENT, listen);
  }, []);
}

type JumpProps = { id: string; className?: string; children: React.ReactNode };

/** A link to a player's ledger in the table on this page. */
export function RowJump({ id, className, children }: JumpProps) {
  return (
    <a
      href={`?p=${id}`}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));
      }}
    >
      {children}
    </a>
  );
}
