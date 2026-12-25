// Commits data/raw and pushes it to main, which is what deploys the site. Used by the nightly workflow only.
import { execFileSync } from "node:child_process";
import { ROOT } from "./pbp.ts";

const PUSH_TRIES = 3;

const run = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { cwd: ROOT, encoding: "utf8" }).trim();
const git = (...args: string[]) => run("git", ...args);

/** Safe to call when nothing changed. Also pushes a commit that an earlier call could not. */
export function publish(message: string) {
  if (git("status", "--porcelain", "--", "data/raw")) {
    try {
      // Everything must still score before it goes live.
      run(process.execPath, "scripts/build-data.ts");
    } catch (err) {
      git("checkout", "--", "data/raw");
      git("clean", "-fdq", "--", "data/raw");
      throw new Error(`new data does not score, dropped it: ${err}`);
    }
    git("add", "data/raw");
    git("commit", "-m", message);
  }
  if (git("rev-list", "--count", "origin/main..HEAD") === "0") return;

  let lastError: unknown;
  for (let i = 0; i < PUSH_TRIES; i++) {
    try {
      git("pull", "--rebase", "origin", "main");
    } catch (err) {
      if (abandonConflict()) throw new Error("someone else changed the same data, took theirs");
      lastError = err;
      continue;
    }
    try {
      git("push", "origin", "HEAD:main");
      console.log(`published: ${message}`);
      return;
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`could not push: ${lastError}`);
}

/** Someone else changed the same data: take theirs, and the next look pulls whatever is still missing. */
function abandonConflict(): boolean {
  try {
    git("rebase", "--abort");
  } catch {
    return false; // No rebase under way, so the pull failed on the network and the commit is still good
  }
  git("reset", "--hard", "origin/main");
  return true;
}
