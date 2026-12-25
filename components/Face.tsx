"use client";

import { useEffect, useRef, useState } from "react";
import noPhoto from "@/lib/no-photo.json";
import { faceUrl, logoUrl, teamFor, teamName } from "@/lib/teams";

/** Players the image server only has a grey outline for (scripts/faces.ts). */
const NO_PHOTO = new Set(noPhoto);

type FaceProps = { id: string; name: string; size?: number; eager?: boolean };

/** Whether to give up on a picture, and the ref and handler that find out. */
function usePicture() {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  // An image can fail before the page's scripts run, and that error event is gone by then.
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth === 0) setFailed(true);
  }, []);
  return { failed, ref, onError: () => setFailed(true) };
}

/** A player's headshot from the NBA's own image server, or initials when it has none. Decorative: the name is beside it. */
export function Face({ id, name, size = 32, eager }: FaceProps) {
  const { failed, ref, onError } = usePicture();
  const words = name.split(" ");
  return (
    <span className="face" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden="true">
      {failed || NO_PHOTO.has(id) ? (
        `${words[0][0]}${words.length > 1 ? words[1][0] : ""}`
      ) : (
        // A plain img: the source is already the right size, and the image optimizer is billed per picture.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={ref}
          src={faceUrl(id)}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={onError}
        />
      )}
    </span>
  );
}

/**
 * The same photo, large and uncut: the source is a bust on a clear background, so it stands on
 * whatever rule is under it. A player the NBA has no photo of
 * gets the team's logo in its place.
 */
export function Bust({ id, team }: { id: string; team: string }) {
  const { failed, ref, onError } = usePicture();
  if (failed) return null;
  if (NO_PHOTO.has(id)) {
    const logo = teamFor(team);
    if (!logo) return null;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={ref}
        className="bust bust-logo"
        src={logoUrl(logo)}
        alt=""
        width={260}
        height={190}
        onError={onError}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      className="bust"
      src={faceUrl(id, "520x380")}
      srcSet={`${faceUrl(id)} 260w, ${faceUrl(id, "520x380")} 520w, ${faceUrl(id, "1040x760")} 1040w`}
      // a little under the drawn width on phones, so a 3x screen takes the 55 KB file
      sizes="(max-width: 720px) 170px, 340px"
      alt=""
      width={260}
      height={190}
      fetchPriority="high"
      decoding="async"
      onError={onError}
    />
  );
}

/** A team's logo, or nothing for a team that no longer exists: its code is always written beside it. */
export function TeamLogo({ code, size = 20, eager }: { code: string; size?: number; eager?: boolean }) {
  const { failed, ref, onError } = usePicture();
  const team = teamFor(code);
  if (!team) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      className="team-logo"
      // keeps its space, so a line of text does not move
      style={failed ? { visibility: "hidden" } : undefined}
      onError={onError}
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
