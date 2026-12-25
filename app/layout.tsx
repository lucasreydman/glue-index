import type { Metadata } from "next";
import { Sofia_Sans, Sofia_Sans_Extra_Condensed, Sometype_Mono } from "next/font/google";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";
import { NavProgress } from "@/components/NavProgress";
import { getIndex } from "@/lib/data";
import { ACRONYM } from "@/lib/formula";
import { DESCRIPTION, SITE_NAME, SITE_URL, pageMeta } from "@/lib/meta";
import "./globals.css";

const sans = Sofia_Sans({ subsets: ["latin"], variable: "--font-sans" });
const display = Sofia_Sans_Extra_Condensed({ subsets: ["latin"], variable: "--font-display" });
const mono = Sometype_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  // The defaults for any page that sets nothing of its own, minus a canonical address it would get wrong.
  ...pageMeta({ title: SITE_NAME, description: DESCRIPTION }),
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const index = await getIndex();
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="site-header" style={{ viewTransitionName: "site-header" }}>
          <div className="wrap site-header-inner">
            <Link href="/" className="brand" aria-label="GLUE Index home">
              <svg className="brand-mark" viewBox="0 0 20 20" aria-hidden="true">
                <rect x="10" y="2" width="9" height="4" className="mark-credit" />
                <rect x="10" y="8" width="5" height="4" className="mark-credit" />
                <rect x="3" y="14" width="7" height="4" className="mark-debit" />
              </svg>
              <span className="brand-name">GLUE</span>
              <span className="brand-sub">{ACRONYM}</span>
            </Link>
            <NavLinks season={index.seasons[0]} />
          </div>
          <NavProgress />
        </header>
        <main id="main" className="wrap main">
          {children}
        </main>
        <footer className="wrap site-footer">
          <p>
            Play-by-play data from <a href="https://www.pbpstats.com">pbpstats.com</a>. Regular season only. Not
            affiliated with the NBA.
          </p>
          <p>
            <Link href="/method">How GLUE is calculated</Link> · <Link href="/compare">Compare players</Link> · <a href="/feed.xml">Feed</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
