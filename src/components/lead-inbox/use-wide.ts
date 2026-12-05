"use client";

import { useSyncExternalStore } from "react";

/** #1260 slice 4: two panes (list + the selected person) from 1280 px; server and first paint are one pane. */
const WIDE = "(min-width: 1280px)";
export function useWide(): boolean {
  return useSyncExternalStore(
    (change) => {
      const query = typeof window !== "undefined" ? window.matchMedia?.(WIDE) : undefined;
      query?.addEventListener("change", change);
      return () => query?.removeEventListener("change", change);
    },
    () => Boolean(window.matchMedia?.(WIDE).matches),
    () => false,
  );
}

export function initials(name: string | null): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return words.length ? (words[0][0] + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase() : "?";
}
