"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { TEAM_HITS, find, hrefFor, playerEntries } from "@/lib/finder";
import type { FinderPlayer, Hit } from "@/lib/finder";
import { Face, TeamLogo } from "./Face";
import { finder } from "./finderControl";
import { addRecent, clearRecent, readRecent } from "./finderRecent";

type Entries = ReturnType<typeof playerEntries>;
type Group = { title?: string; hits: Hit[] };

/** One request for the whole visit. A failed one is forgotten, so the next open tries again. */
let request: Promise<Entries> | null = null;
function load(): Promise<Entries> {
  request ??= fetch("/data/search.json")
    .then((r) => (r.ok ? (r.json() as Promise<FinderPlayer[]>) : Promise.reject(new Error(String(r.status)))))
    .then(playerEntries)
    .catch((e) => {
      request = null;
      throw e;
    });
  return request;
}

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName));

/** Finds any player or team from any page. Opened by the header button, the phone tab or the / key. */
export function Finder() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  /** The row Enter opens. -1 on an empty box, until the arrow keys or the pointer pick one. */
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<Hit[]>([]);
  const [players, setPlayers] = useState<Entries | null>(null);
  const [failed, setFailed] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const get = () =>
      load().then(
        (p) => {
          setPlayers(p);
          setFailed(false);
        },
        () => setFailed(true),
      );
    finder.load = get;
    finder.open = () => {
      if (!dialog.current || dialog.current.open) return;
      dialog.current.showModal();
      input.current?.focus();
      setQuery("");
      setActive(-1);
      setRecent(readRecent());
      setOpen(true);
      get();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      e.preventDefault();
      finder.open();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Back and forward change the page under an open dialog.
  useEffect(() => dialog.current?.close(), [pathname]);

  // A phone keyboard covers the page without resizing it, so the dialog is fitted to what is left.
  useEffect(() => {
    const view = window.visualViewport;
    if (!open || !view) return;
    const fit = () => {
      dialog.current?.style.setProperty("--view-h", `${view.height}px`);
      dialog.current?.style.setProperty("--view-top", `${view.offsetTop}px`);
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [open]);

  const typed = query.trim() !== "";
  const groups = useMemo<Group[]>(() => {
    if (typed) return [{ hits: find(query, players ?? []) }];
    return [...(recent.length ? [{ title: "Recent", hits: recent }] : []), { title: "Teams", hits: [...TEAM_HITS] }];
  }, [typed, query, players, recent]);
  const total = groups.reduce((n, g) => n + g.hits.length, 0);

  // Arrow keys can move past the edge of the list.
  useEffect(() => {
    if (open) document.getElementById(`find-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && total) {
      e.preventDefault();
      setActive((a) => (e.key === "ArrowDown" ? (a + 1) % total : a > 0 ? a - 1 : total - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      // The link's own click, so the progress line and the page transition run as they do for a tap.
      document.getElementById(`find-${active}`)?.click();
    }
  };

  const status = !typed || total ? "" : failed ? "Players did not load. Check your connection" : players ? "No match. Players are scored from 2005-06 on" : "Loading players";

  let index = 0;
  return (
    <dialog
      ref={dialog}
      className="finder"
      aria-label="Search players and teams"
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="finder-box">
        <div className="finder-bar">
          <Search size={20} strokeWidth={1.5} aria-hidden="true" />
          <input
            ref={input}
            type="text"
            inputMode="search"
            enterKeyHint="go"
            role="combobox"
            aria-label="Player or team"
            aria-expanded={total > 0}
            aria-controls="finder-list"
            aria-autocomplete="list"
            aria-activedescendant={open && total && active >= 0 ? `find-${active}` : undefined}
            placeholder="Player or team"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(e.target.value.trim() ? 0 : -1);
            }}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="finder-close" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <p className="finder-status" role="status">
          {status}
        </p>
        <div className="finder-list" id="finder-list" role="listbox" aria-label="Players and teams">
          {open &&
            groups.map((g) => (
              <div key={g.title ?? "found"} role="group" aria-label={g.title}>
                {g.title && (
                  <p className="finder-title" role="presentation">
                    {g.title}
                    {g.title === "Recent" && (
                      <button
                        type="button"
                        aria-label="Clear recent searches"
                        onClick={() => {
                          clearRecent();
                          setRecent([]);
                          setActive(-1);
                          input.current?.focus();
                        }}
                      >
                        Clear
                      </button>
                    )}
                  </p>
                )}
                {g.hits.map((h) => {
                  const i = index++;
                  return (
                    <Link
                      key={h.id}
                      id={`find-${i}`}
                      href={hrefFor(h)}
                      prefetch={false}
                      role="option"
                      aria-selected={i === active}
                      tabIndex={-1}
                      className="finder-hit"
                      onPointerMove={() => i !== active && setActive(i)}
                      onClick={(e) => {
                        addRecent(h);
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey) dialog.current?.close();
                      }}
                    >
                      {h.kind === "team" ? (
                        <span className="finder-logo">
                          <TeamLogo code={h.id} size={32} />
                        </span>
                      ) : (
                        <Face id={h.id} name={h.name} size={40} />
                      )}
                      <span className="finder-name">{h.name}</span>
                      <span className="finder-team">
                        {h.kind === "player" && !h.last && <TeamLogo code={h.team} size={20} />}
                        {h.last ? `last played ${h.last}` : h.team}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}
        </div>
      </div>
    </dialog>
  );
}
