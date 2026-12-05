"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ConfirmOptions } from "@/components/ui/confirm-dialog";

/** The dialog itself, split out so the Radix dialog code loads when a confirmation is first asked for, not with the page. */
export function ConfirmDialogView({ open, shown, settle }: { open: boolean; shown: ConfirmOptions | null; settle: (confirmed: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={(open) => { if (!open) settle(false); }}>
      {shown && (
        // Radix links the description itself; without one, say so explicitly.
        <DialogContent className="p-6 sm:max-w-md" {...(shown.description ? {} : { "aria-describedby": undefined })}>
          <DialogTitle className="text-lg font-semibold text-slate-950">{shown.title}</DialogTitle>
          {shown.description && <DialogDescription className="mt-2 text-sm text-slate-600">{shown.description}</DialogDescription>}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => settle(false)}>{shown.cancelLabel ?? "Cancel"}</Button>
            <Button
              className={shown.tone === "danger" ? "border-red-700 bg-red-700 text-white hover:bg-red-800" : undefined}
              onClick={() => settle(true)}
            >
              {shown.confirmLabel}
            </Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
    );
}
