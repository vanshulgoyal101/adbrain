"use client";

import { useNotices, useNoticeGroup } from "@/i18n/notices";
import { ImageIcon } from "lucide-react";
import { savedCreativeDescription } from "@/lib/creative/concept";
import { Status } from "@/components/ui/status";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Creative } from "@/lib/types";

export function CreativePreview({
  businessName,
  creative,
  onClose,
}: {
  businessName: string;
  creative: Creative;
  onClose: () => void;
}) {
  const tx = useNoticeGroup("studioTexts");
  const tn = useNotices();
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="scrollbar-stable max-w-5xl overflow-y-scroll">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur sm:px-6">
          <div>
            <DialogDescription className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700">
              {tx("feedPreview")}
            </DialogDescription>
            <DialogTitle className="mt-0.5 text-lg font-semibold text-slate-950">
              {tx("reviewBeforeApproval")}
            </DialogTitle>
          </div>
          <DialogClose aria-label={tn("labels.closePreview")} />
        </header>

        <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
          <div className="flex min-h-[320px] items-center justify-center bg-slate-100 p-5 sm:p-8">
            {creative.image_url ? (
              <img
                src={creative.image_url}
                alt={creative.headline ?? tn("studio.adCreativeAlt")}
                className="max-h-[62vh] w-full max-w-[620px] object-contain shadow-sm"
              />
            ) : (
              <div className="flex aspect-square w-full max-w-[520px] items-center justify-center bg-slate-200">
                <ImageIcon className="h-10 w-10 text-slate-400" />
              </div>
            )}
          </div>

          <div className="flex flex-col border-t border-slate-200 lg:border-l lg:border-t-0">
            <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">{businessName}</p>
                  <p className="text-xs text-slate-500">{tx("sponsored")}</p>
                </div>
                <Status tone={creative.status === "approved" ? "live" : "review"} className="text-sm text-slate-600">
                  {creative.status === "approved" ? tx("approved") : tx("needsReview")}
                </Status>
              </div>
            </div>
            <div className="flex flex-1 flex-col gap-5 px-5 py-5 sm:px-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                  {tx("primaryText")}
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">
                  {creative.primary_text || tn("studio.noPrimaryText")}
                </p>
              </div>
              <div className="border-t border-slate-200 pt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                  {tx("headline")}
                </p>
                <p className="mt-2 font-semibold text-slate-950">
                  {creative.headline || tn("studio.noHeadline")}
                </p>
              </div>
              {savedCreativeDescription(creative.generation) && (
                <div className="border-t border-slate-200 pt-5">
                  <p className="text-xs font-semibold text-slate-400">{tx("description")}</p>
                  <p className="mt-2 break-words text-sm leading-6 text-slate-700">{savedCreativeDescription(creative.generation)}</p>
                </div>
              )}
              <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-200 pt-5">
                <span className="text-xs text-slate-500">
                  {tx("feedPlacement")}
                </span>
                {creative.cta && (
                  <span className="rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
                    {creative.cta}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
