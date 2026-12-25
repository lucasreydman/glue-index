import Link from "next/link";
import { oldTeamName, teamFor, teamName } from "@/lib/teams";
import { TeamLogo } from "./Face";

/** A team's logo and code, linked to its page. A team that no longer exists is plain text. */
export function TeamLink({ code, logoOnly }: { code: string; logoOnly?: boolean }) {
  const team = teamFor(code);
  if (!team) return <span>{oldTeamName(code)}</span>;
  return (
    <Link href={`/team/${code}`} className={logoOnly ? "team-link team-link-logo" : "team-link"} prefetch={false}>
      <TeamLogo code={code} size={logoOnly ? 24 : 18} />
      {logoOnly ? <span className="sr-only">{teamName(team)}</span> : code}
    </Link>
  );
}

/** Every team in a player's header. */
export function TeamLinks({ codes }: { codes: string[] }) {
  return (
    <span className="team-links">
      {codes.map((code) => (
        <TeamLink key={code} code={code} />
      ))}
    </span>
  );
}
