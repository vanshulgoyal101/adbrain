import type { ReactNode } from "react";
import { requestLocale } from "@/i18n/request-locale";
import { translator } from "@/i18n/locale";

/** #1226: a route's loading shape, announced as "Loading workspace" in the owner's language; the skeleton itself is hidden from screen readers. */
export async function WorkspaceLoading({ children }: { children: ReactNode }) {
  const label = translator(await requestLocale(), "shell")("loadingWorkspace");
  return (
    <div role="status" aria-label={label} aria-busy="true" className="min-h-[60vh] w-full">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">{children}</div>
    </div>
  );
}
