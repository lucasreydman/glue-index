"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { LATE, gameDay, signed } from "@/lib/format";
import { teamFor } from "@/lib/teams";
import { Face, TeamLogo } from "./Face";

type Side = { code: string; best: { id: string; name: string; glue: number } | null };
export type Day = { date: string; title: string; games: { away: Side; home: Side; tip?: string }[] };

const never = () => () => {};
const CLOCK = { hour: "numeric", minute: "2-digit", timeZoneName: "short" } as const;

/**
 * Only the reader's clock knows which day it is and what time that is for him. This does what the
 * component does below, but while the page is still being read in, so nothing moves afterwards.
 */
const SCRIPT = `{const at=document.currentScript.parentNode,day=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York"}).format(new Date(Date.now()-${LATE}));
for(const s of at.querySelectorAll("[data-day]"))s.hidden=s.dataset.day!==day;
for(const t of at.querySelectorAll("time"))t.textContent=new Date(t.dateTime).toLocaleTimeString("en-US",${JSON.stringify(CLOCK)})}`;

function Leader({ code, best }: Side) {
  return (
    <Link href={best ? `/player/${best.id}` : `/team/${code}`} className="tonight-side" prefetch={false}>
      {best && <Face id={best.id} name={best.name} size={36} />}
      <span className="runner-who">
        <span className="tonight-name">{best ? best.name : teamFor(code)?.name}</span>
        <span className="runner-team with-logo">
          {best && code}
          {best && <span className={`num ${best.glue < 0 ? "down" : "up"}`}>{signed(best.glue)}</span>}
        </span>
      </span>
    </Link>
  );
}

/** Holds a few days of games and shows the reader's. A day without games shows nothing. */
export function TonightList({ days }: { days: Day[] }) {
  const today = useSyncExternalStore(never, () => gameDay(new Date()), () => null);
  const timeZone = today ? undefined : "America/New_York";
  return (
    <div className="tonight-days">
      {days.map((day) => (
        <section key={day.date} className="tonight" data-day={day.date} hidden={day.date !== today} suppressHydrationWarning>
          <h2 className="section-title">{day.title}</h2>
          <ul>
            {day.games.map(({ away, home, tip }) => (
              <li key={home.code}>
                <span className="tonight-game">
                  <span className="with-logo">
                    <TeamLogo code={away.code} size={24} />
                    {away.code} <span className="page-title-dim">at</span>
                    <TeamLogo code={home.code} size={24} />
                    {home.code}
                  </span>
                  {tip ? (
                    <time className="meta" dateTime={tip} suppressHydrationWarning>
                      {new Date(tip).toLocaleTimeString("en-US", { ...CLOCK, timeZone })}
                    </time>
                  ) : (
                    <span className="meta">Time not set</span>
                  )}
                </span>
                <Leader {...away} />
                <Leader {...home} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <script
        // React warns about a script it would have to run itself. In the browser this one is spent.
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: SCRIPT }}
      />
    </div>
  );
}
