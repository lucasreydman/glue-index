import { COMPONENTS } from "./formula";

/**
 * Each component's weighted z-score, from the raw counts and the board's own averages.
 * Rounded exactly as scripts/build-data.ts rounds the stored ones, so a ledger opened
 * in the browser shows the same figures as the lead card.
 */
export function contributions(v: number[], mean: number[], sd: number[]): number[] {
  return v.map((x, i) => (sd[i] > 0 ? Math.round(((COMPONENTS[i].weight * (x - mean[i])) / sd[i]) * 1000) / 1000 : 0));
}
