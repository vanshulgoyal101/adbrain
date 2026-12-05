"use client";
import { useNotices } from "@/i18n/notices";
import { cn } from "@/lib/utils";

export type EditorTab = "text" | "picture" | "background";

const TABS: readonly (readonly [EditorTab, string])[] = [
  ["text", "Ad text"],
  ["picture", "Words on picture"],
  ["background", "Background"],
];

/** The Edit tab strip: arrows, Home and End move focus between tabs, Enter or Space picks one. */
export function EditorTabs({ tab, busy, onSelect }: { tab: EditorTab; busy: boolean; onSelect: (tab: EditorTab) => void }) {
  const tn = useNotices();
  return (
    <div role="tablist" aria-label={tn("labels.whatToEdit")} className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
      {TABS.map(([id, label], index) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          tabIndex={tab === id ? 0 : -1}
          disabled={busy}
          onClick={() => onSelect(id)}
          onKeyDown={(event) => {
            const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
            const target = event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : step ? (index + step + TABS.length) % TABS.length : -1;
            if (target < 0) return;
            event.preventDefault();
            (event.currentTarget.parentElement?.children[target] as HTMLElement | undefined)?.focus();
          }}
          className={cn(
            "min-h-9 rounded-md px-1 py-1 text-xs font-medium leading-tight transition-colors disabled:opacity-60 sm:text-sm",
            tab === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
