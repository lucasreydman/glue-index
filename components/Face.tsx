"use client";

import { useEffect, useRef, useState } from "react";
import { faceUrl, logoUrl, teamFor, teamName } from "@/lib/teams";

type FaceProps = { id: string; name: string; size?: number; eager?: boolean };

/** A player's headshot from the NBA's own image server, or initials when it has none. Decorative: the name is beside it. */
export function Face({ id, name, size = 32, eager }: FaceProps) {
  const img = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  // An image can fail before the page's scripts run, and that error event is gone by then.
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth === 0) setFailed(true);
  }, []);
  const words = name.split(" ");
  return (
    <span className="face" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden="true">
      {failed ? (
        `${words[0][0]}${words.length > 1 ? words[1][0] : ""}`
      ) : (
        // A plain img: the source is already the right size, and the image optimizer is billed per picture.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={img}
          src={faceUrl(id)}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

/** A team's logo, or nothing for a team that no longer exists: its code is always written beside it. */
export function TeamLogo({ code, size = 20, eager }: { code: string; size?: number; eager?: boolean }) {
  const team = teamFor(code);
  if (!team) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="team-logo"
      src={logoUrl(team)}
      alt=""
      title={teamName(team)}
      width={size}
      height={size}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}
