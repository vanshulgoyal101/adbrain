import { ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DraftDTO } from "@/lib/campaign/connect-contracts";
import { formatMoney } from "@/lib/format";

export function SavedDraftsList({ drafts, busy, checking, title, onReopen, onRemove }: {
  drafts: DraftDTO[];
  busy: boolean;
  checking: boolean;
  title: string;
  onReopen: (draftId: string) => void;
  onRemove: (draft: DraftDTO) => void;
}) {
  return (
    <details aria-label={title} className="group border-y border-slate-200 py-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-90" aria-hidden="true" />
        <h2>{title}</h2>
        <span className="font-normal text-slate-500">({drafts.length})</span>
      </summary>
      <ul className="mt-1 divide-y divide-slate-100">
        {drafts.map((draft) => <li key={draft.draftId} className="flex min-w-0 items-center justify-between gap-3 py-2">
          <button type="button" disabled={busy || checking} onClick={() => onReopen(draft.draftId)} className="min-h-11 min-w-0 flex-1 text-left text-sm font-medium text-slate-800 hover:text-blue-700 disabled:opacity-50">
            <span className="block wrap-break-word">{draft.input.name}</span>
            <span className="mt-0.5 block text-xs font-normal text-slate-500">{formatMoney(draft.input.dailyBudgetRupees)} per ad set</span>
          </button>
          <Button variant="ghost" size="sm" className="h-11 w-11 p-0" title={`Remove ${draft.input.name}`} aria-label={`Remove ${draft.input.name}`} disabled={busy} onClick={() => onRemove(draft)}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
        </li>)}
      </ul>
    </details>
  );
}
