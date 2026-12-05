"use client";

import Link from "next/link";
import { CheckCircle2, Save } from "lucide-react";
import type { SaveState } from "@/app/(app)/brand/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useNoticeGroup } from "@/i18n/notices";

export type BrandSaveState = SaveState & { submittedRevision?: number };

export function BrandSaveBar({
  state,
  revision,
  pending,
  autofilling,
}: {
  state: BrandSaveState;
  revision: number;
  pending: boolean;
  autofilling: boolean;
  "data-product-event"?: "brand.save";
}) {
  const tx = useNoticeGroup("brandTexts");
  return (
    <div id="brand-save" role="group" aria-labelledby="brand-save-button" tabIndex={-1} className="scroll-mt-20 flex min-h-32 flex-wrap content-start items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:min-h-0">
      <Button id="brand-save-button" type="submit" data-product-event="brand.save" disabled={pending || autofilling}>
        {pending ? <Spinner /> : <Save className="h-4 w-4" />}
        Save your business
      </Button>
      {/* #1262: always in the page, so screen readers announce "Saved" or the error when it appears. */}
      <span role="status" className="inline-flex items-center gap-1.5 text-sm empty:hidden">
        {state.ok && state.submittedRevision === revision && !pending
          ? <span className="inline-flex items-center gap-1.5 text-blue-700"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {tx("saved")}</span>
          : state.error ? <span className="text-red-600">{state.error}</span> : null}
      </span>
      {state.ok && state.submittedRevision === revision && !pending && (
        // #681: the next step sits beside Saved, so a phone isn't left at the bottom of the page.
        <Link href="/create" className="ml-auto inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-blue-700 hover:bg-slate-100">
          Next: Create ads
        </Link>
      )}
    </div>
  );
}
