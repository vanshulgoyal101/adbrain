"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { ConfirmOptions } from "@/components/ui/confirm-dialog";

/**
 * #3241: while the Brand form has unsaved edits, leaving through a link asks first (a dialog that
 * Escape cancels), and closing the tab gets the browser's own prompt. Same-page `#` links pass.
 */
export function useLeaveGuard(dirty: boolean, confirm: (options: ConfirmOptions) => Promise<boolean>, options: ConfirmOptions) {
  const router = useRouter();
  const latest = useRef({ confirm, options });
  useEffect(() => { latest.current = { confirm, options }; });

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      const destination = url.pathname + url.search + url.hash;
      void latest.current.confirm(latest.current.options).then(leave => { if (leave) router.push(destination); });
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, router]);
}
