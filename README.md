# GLUE Index

**G**ritty, **L**ow-**U**sage, **E**rrorless. An NBA index for the players who win possessions and avoid
mistakes without needing the ball: seven credits, seven debits, each z-scored and weighted.

The site shows the top glue guys of every night, season leaderboards back to 2005-06, career totals
and a page per player. The full method is on the site's `/method` page and the weights live in
[`lib/formula.ts`](lib/formula.ts).

## How it works

```
pbpstats.com ──▶ scripts/fetch.ts ──▶ data/raw/        (committed)
                                         │
                 scripts/build-data.ts ◀─┘
                         │
                         ├──▶ data/site/     scored JSON the pages are built from
                         └──▶ public/data/   the same boards as a public JSON API,
                                  │          and search.json for the search dialog
                                  │
                              next build ──▶ static site on Vercel
```

- **Nightly.** `.github/workflows/nightly.yml` is scheduled every hour, because GitHub starts scheduled
  runs hours late. A run first asks ESPN's scoreboard which games were played. If they are all stored it
  stops there. If not, it compares the whole season with the pbpstats schedule and pulls every night that
  is missing, partial or different. Between midnight and 9:30am Eastern it stays on and looks again every
  15 minutes until last night is complete.
- **Partial nights are published.** A game counts once both teams have rows and their player points add up
  to the final score. The rest of the slate is listed under `missing` until it does. A pull that would
  lose a stored game or player is refused.
- **After a new night** the two before it are pulled again for stat corrections, and season totals and
  contracts are refreshed. Otherwise those two refresh once a week, which also keeps GitHub from switching
  the schedule off after 60 days without a commit.
- **The games of the next few days**, for "Tonight's games" on the home page, are pulled last and saved along
  with a new night, or alone when today's or tomorrow's changed. A failure there is only logged.
- **Pushing** `data/raw` to main triggers a Vercel build, which scores everything again.
- **A red run** means something went wrong: a source was down, a check failed or the push did not get
  through. A game that is merely late does not fail the run.
- **Raw data is the only thing stored.** Scores are always recomputed from it. Files with a `fields` list
  hold pbpstats' own columns (see [`scripts/lib/fields.ts`](scripts/lib/fields.ts)), including some the
  formula does not use, so a formula change needs no re-pull. A file without it is in an old
  format that lacks charges: the build refuses it and the nightly job pulls it again.
- **Single games** are scored against the season to date, not the night's slate. See `/method`.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run the site locally (run `pnpm data` first) |
| `pnpm data` | Score `data/raw` into `data/site` and `public/data` |
| `node scripts/check-verdicts.ts` | Derive every number in the generated sentences again (run `pnpm data` first) |
| `pnpm build` | `pnpm data`, then build the static site |
| `pnpm nightly` | What the cron job runs, once and without publishing |
| `pnpm test` | Run the nightly job against made-up sources |
| `pnpm typecheck` | Type check (run `pnpm data` first), with Next.js route types generated first |
| `node scripts/fetch.ts sync 2025-26` | Repair or backfill any night of a season. Resumable |
| `node scripts/fetch.ts sync 2025-26 --force` | Pull every night of a season again. Slow, one request per date |
| `node scripts/fetch.ts seasons 2005-06 2026-27` | Refresh season totals for a range |

Requires Node 24 or later, which runs the TypeScript scripts directly.

## JSON

- `/data/latest.json`: the most recent night. Has `missing` while a game is still to come
- `/data/glue-YYYY-MM-DD.json`: any scored night
- `/data/season-YYYY-YY.json`: a season leaderboard. `settled` is false in the first 20 games of a season

`/feed.xml` is an Atom feed of the last 30 complete nights.

Data from [pbpstats.com](https://www.pbpstats.com). Slates from ESPN, contracts from Basketball
Reference. Not affiliated with the NBA.
