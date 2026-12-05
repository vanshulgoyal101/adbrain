import type { ReactNode } from "react";
import { requestLocale } from "@/i18n/request-locale";
import { translator } from "@/i18n/locale";

/** The announced, busy wrapper; synchronous so the shell can use it as a Suspense fallback. */
export function WorkspaceLoadingView({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="min-h-[60vh] w-full">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">{children}</div>
    </div>
  );
}

/** #1226: a route's loading shape, announced as "Loading workspace" in the owner's language. */
export async function WorkspaceLoading({ children }: { children: ReactNode }) {
  return <WorkspaceLoadingView label={translator(await requestLocale(), "shell")("loadingWorkspace")}>{children}</WorkspaceLoadingView>;
}

