"use client";

import { useEffect } from "react";

/** "(3) " in front of the tab title while enquiries are unseen (#3325); 99+ above 99. */
export function unseenTitlePrefix(count: number): string {
  return count > 0 ? `(${count > 99 ? "99+" : count}) ` : "";
}

/**
 * Keeps that prefix on the tab title. Next sets the title on every page change, so a watcher puts the prefix
 * back after it; removing it again (count 0, or the owner opening Enquiries) leaves the page's own title.
 */
export function useUnseenTitle(count: number) {
  useEffect(() => {
    const prefix = unseenTitlePrefix(count);
    if (!prefix || !document.head) return;
    const apply = () => { if (!document.title.startsWith(prefix)) document.title = prefix + document.title.replace(/^\((?:\d+\+?)\) /, ""); };
    apply();
    const watcher = new MutationObserver(apply);
    watcher.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => {
      watcher.disconnect();
      if (document.title.startsWith(prefix)) document.title = document.title.slice(prefix.length);
    };
  }, [count]);
}
