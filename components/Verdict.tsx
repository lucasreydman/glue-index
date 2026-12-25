import Link from "next/link";

type Props = { text: string; name?: string; href?: string };

/** The generated sentences, with the player they are about linked where the name appears. */
export function Verdict({ text, name, href }: Props) {
  if (!name || !href || !text.startsWith(name)) return <p className="verdict">{text}</p>;
  return (
    <p className="verdict">
      <Link href={href}>{name}</Link>
      {text.slice(name.length)}
    </p>
  );
}
