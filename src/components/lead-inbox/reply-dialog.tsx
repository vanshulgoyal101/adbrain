"use client";

import { MessageCircle } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { whatsappReplyLink } from "@/lib/leads/first-reply";
import type { replyChoices } from "@/lib/leads/reply-choices";
import type { enquiriesTranslator } from "@/i18n/words";
import type { Lead } from "@/lib/types";

/** The "pick a message" dialog for a WhatsApp reply (#1260); closed while there is no lead to reply to. */
export function LeadReplyDialog({ lead, info, t, onContacted, onClose }: {
  lead: Lead | null; info: { name: string; choices: ReturnType<typeof replyChoices> } | null;
  t: ReturnType<typeof enquiriesTranslator>; onContacted: (lead: Lead) => void; onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(info)} onOpenChange={(open) => { if (!open) onClose(); }}>
    {lead && info && <DialogContent className="sm:max-w-md">
      <div className="flex items-start justify-between gap-2 px-4 pt-4">
        <div className="min-w-0 pt-2">
          <DialogTitle className="text-[17px] font-semibold leading-6 text-slate-900">{t(info.choices.kind === "follow-up" ? "reply.followUp" : "reply.choose")}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-slate-600">{t("reply.description", { name: info.name })}</DialogDescription>
        </div>
        <DialogClose aria-label={t("reply.close")} />
      </div>
      <ul className="flex flex-col gap-2 p-4">
        {info.choices.texts.map((text) => <li key={text}>
          <a href={whatsappReplyLink(lead.phone, text) ?? undefined} target="_blank" rel="noopener noreferrer"
            onClick={() => { onContacted(lead); onClose(); }}
            className="flex min-h-11 items-start gap-2 rounded-lg border border-slate-300 px-3 py-2.5 text-[15px] leading-[22px] text-slate-800 hover:border-primary hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <MessageCircle size={16} className="mt-[3px] shrink-0 text-primary" aria-hidden="true" /><span>{text}</span>
          </a>
        </li>)}
      </ul>
    </DialogContent>}
  </Dialog>
  );
}
