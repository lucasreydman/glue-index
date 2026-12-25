import Link from "next/link";

/** What the number is, in one line, for someone who arrived from a shared link. */
export function GlueLine() {
  return (
    <p className="glue-line">
      <Link href="/method">GLUE</Link> is gritty, low-usage, errorless play: possessions won, minus mistakes. Zero is
      average
    </p>
  );
}
