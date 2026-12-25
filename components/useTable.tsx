"use client";

import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { startTransition, useEffect, useRef, useState } from "react";
import { count } from "@/lib/format";
import { hydration } from "@/lib/hydrated";
import type { RowLink } from "./rowLink";

/** Rows in the page before anyone asks for more. */
export const STEP = 40;

type Sort<K> = { key: K; desc: boolean };
type Saved<K> = { id: string; query: string; sort: Sort<K>; limit: number; link: RowLink };

/** What this history entry remembers about the table, so Back lands on the same rows. */
function saved<K>(id: string): Saved<K> | null {
  // The first page is server HTML: starting from anything but the defaults would not match it.
  if (!hydration.done || typeof window === "undefined") return null;
  const table = window.history.state?.glueTable as Saved<K> | undefined;
  return table?.id === id ? table : null;
}

/**
 * Search, sort and rows-on-screen for a long table. Only `limit` rows are in the page;
 * more are added shortly before the reader scrolls to the end of them. All of it is kept
 * on the history entry, so opening a player and going back returns to the same place.
 */
export function useTable<K>(id: string, initial: Sort<K>) {
  const [start] = useState(() => saved<K>(id));
  const [query, setQuery] = useState(start?.query ?? "");
  const [sort, setSort] = useState<Sort<K>>(start?.sort ?? initial);
  const [limit, setLimit] = useState(start?.limit ?? STEP);
  // What the address asks for. LinkWatch fills it in once the page is in the browser.
  const [link, setLink] = useState<RowLink>(start?.link ?? { p: null, game: null });

  useEffect(() => {
    const table: Saved<K> = { id, query, sort, limit, link };
    window.history.replaceState({ ...window.history.state, glueTable: table }, "");
  }, [id, query, sort, limit, link]);

  return {
    query,
    setQuery,
    sort,
    setSort,
    limit,
    showMore: () => setLimit((l) => l + STEP),
    /** Loads whole batches until the first `n` rows are on the page. */
    showAtLeast: (n: number) => setLimit((l) => Math.max(l, Math.ceil(n / STEP) * STEP)),
    link,
    setLink,
  };
}

type MoreProps = { limit: number; total: number; onMore: () => void };

/** The end of the rows on screen. Coming near it adds the next batch. */
export function MoreRows({ limit, total, onMore }: MoreProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  const add = useRef(onMore);
  useEffect(() => {
    add.current = onMore;
  });
  const more = limit < total;

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) add.current();
      },
      { rootMargin: "600px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [limit, more]);

  if (!more) return null;
  return (
    <div ref={sentinel} className="more-rows">
      Showing {limit} of {count(total)}
    </div>
  );
}

type SearchProps = { value: string; onChange: (value: string) => void; label?: string };

export function SearchBox({ value, onChange, label = "Player or team" }: SearchProps) {
  return (
    <label className="search">
      <Search size={16} strokeWidth={1.5} aria-hidden="true" />
      <span className="sr-only">Filter this table by {label.toLowerCase()}</span>
      <input
        type="search"
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
      />
    </label>
  );
}

type SortHeaderProps<K> = {
  id: K;
  label: string;
  title?: string;
  className?: string;
  sort: Sort<K>;
  onSort: (sort: Sort<K>) => void;
};

export function SortHeader<K>({ id, label, title, className = "num", sort, onSort }: SortHeaderProps<K>) {
  const active = sort.key === id;
  return (
    <th
      scope="col"
      className={className}
      title={title}
      aria-sort={active ? (sort.desc ? "descending" : "ascending") : undefined}
    >
      <button
        type="button"
        className="sort"
        onClick={() => startTransition(() => onSort({ key: id, desc: active ? !sort.desc : id !== "name" }))}
      >
        {label}
        {active && (sort.desc ? <ArrowDown size={12} strokeWidth={1.5} /> : <ArrowUp size={12} strokeWidth={1.5} />)}
      </button>
    </th>
  );
}

/** Rows in the chosen order; ties keep the board's own ranking. */
export function sortRows<R extends { rank: number }>(rows: R[], value: (row: R) => string | number, desc: boolean): R[] {
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    const order = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
    return (desc ? -order : order) || a.rank - b.rank;
  });
}
