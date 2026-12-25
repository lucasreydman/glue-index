import type { Hit } from "@/lib/finder";

// Kept in this browser only. Storage can be blocked or hold something old, and search works without it.
const KEY = "glue:recent";
const KEEP = 6;

export function readRecent(): Hit[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((h): h is Hit => Boolean(h?.id && h.name && h.kind)).slice(0, KEEP) : [];
  } catch {
    return [];
  }
}

function write(list: Hit[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
}

export const addRecent = (hit: Hit) =>
  write([hit, ...readRecent().filter((h) => h.id !== hit.id)].slice(0, KEEP));

export const clearRecent = () => write([]);
