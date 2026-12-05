import { useEffect, type RefObject } from "react";
import { X } from "lucide-react";
import type { AttemptDTO } from "@/lib/meta/connect-contracts";

/** Keeps Tab focus inside the open dialog. */
export function useFocusTrap(open: boolean, dialogRef: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input:not(:disabled), a[href]",
        ),
      );
      if (focusable.length === 0) return;
      const currentIndex = focusable.indexOf(document.activeElement as HTMLElement);
      const nextIndex = event.shiftKey
        ? currentIndex <= 0
          ? focusable.length - 1
          : currentIndex - 1
        : currentIndex === focusable.length - 1
          ? 0
          : currentIndex + 1;
      event.preventDefault();
      focusable[nextIndex]?.focus();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, dialogRef]);
}

/** Resolves after `waitMs`, or at once when the signal aborts. */
export function waitOrAbort(waitMs: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, waitMs);
    const cancel = () => {
      window.clearTimeout(timer);
      resolve();
    };
    if (!signal || signal.aborted) {
      cancel();
      return;
    }
    signal.addEventListener("abort", cancel, { once: true });
  });
}

/** True when the chosen candidate would replace a different saved Page or ad account. */
export function replacesSelection(attempt: AttemptDTO | null, pairId: string | null): boolean {
  const candidate = attempt?.candidates.find((item) => item.pairId === pairId);
  const previous = attempt?.connection?.selected;
  return Boolean(
    candidate &&
    previous &&
    (candidate.assets.adAccountId !== previous.adAccountId || candidate.assets.pageId !== previous.pageId),
  );
}

const STATUS_TEXT: Record<string, string> = {
  loading: "Checking the saved connection.",
  disconnected: "Connect an existing Meta business to continue.",
  selection: "Choose the verified account and Page for this workspace.",
  recovery: "Your draft is preserved while this connection is recovered.",
  connected: "Connection readiness is separate from campaign spending readiness.",
};

export function DialogHeader({ view, title, onClose }: { view: string; title: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
      <div>
        <h2 id="meta-connect-title" className="text-lg font-semibold">{title}</h2>
        <p id="meta-connect-status" aria-live="polite" className="mt-1 text-sm text-slate-600">{STATUS_TEXT[view]}</p>
      </div>
      <button type="button" onClick={onClose} aria-label="Close connection dialog" className="rounded-md p-1 text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600">
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
