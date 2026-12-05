"use client";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createAdsTranslator } from "@/i18n/words";

/** The brief the assistant wrote for a quick start, with a way back to edit it. */
export function QuickBrief({ t, lang, brief, busy, generating, onEdit }: {
  t: ReturnType<typeof createAdsTranslator>; lang?: string; brief: string; busy: boolean; generating: boolean; onEdit: () => void;
}) {
  return (
    <details className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600">
      <summary lang={lang} className="flex min-h-11 cursor-pointer items-center font-medium text-slate-800">{t("whatIllWrite")}</summary>
      <p className="mt-1 whitespace-pre-line">{brief}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" lang={lang} onClick={onEdit} disabled={busy}>
          <Pencil className="h-4 w-4" /> {t("editBrief")}
        </Button>
        {generating && <span lang={lang} className="text-xs text-slate-500">{t("editLater")}</span>}
      </div>
    </details>
  );
}
