"use client";

import Link from "next/link";
import { useNotices } from "@/i18n/notices";

/** #1598 (Designer, #1463): no ads and nothing being made: one block (title, line, one action) under the intro. */
export function StudioEmpty() {
  const tn = useNotices();
  return (
    <section aria-labelledby="review-empty-title" className="flex max-w-xl flex-col items-start gap-2">
      <h2 id="review-empty-title" className="font-display text-[17px] font-semibold leading-6 text-slate-900">{tn("labels.noAdsYet")}</h2>
      <p className="text-[15px] leading-[22px] text-slate-600">{tn("labels.noAdsBody")}</p>
      <Link href="/create" className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover sm:w-auto">
        {tn("labels.makeAdsAction")}
      </Link>
    </section>
  );
}
