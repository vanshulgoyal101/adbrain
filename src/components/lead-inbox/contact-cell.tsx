"use client";

import type { ReactNode } from "react";
import { MessageCircle, Phone } from "lucide-react";
import type { enquiriesTranslator } from "@/i18n/words";
import type { Lead } from "@/lib/types";
import { formatReplyTime, telHref } from "@/lib/leads/first-reply";
import { isMetaTestLead } from "@/lib/leads/test-lead";
import styles from "../lead-inbox.module.css";

/** A row's phone, its WhatsApp and Call actions with the reply time, and the email. */
export function LeadContactCell({ lead: l, info, t, locale, whatsappAction, markContacted }: {
  lead: Lead; info: { first: string | null; contactMinutes: number }; t: ReturnType<typeof enquiriesTranslator>; locale?: "en" | "hi";
  whatsappAction: (className: string | undefined, content: ReactNode) => ReactNode; markContacted: (lead: Lead) => void;
}) {
  const { first, contactMinutes } = info;
  return (
          <td role="cell" className={styles.contact}>
            {!isMetaTestLead(l) && l.phone && (
              <a
                href={telHref(l.phone) ?? undefined}
                className={`${styles.phoneNumber} block text-blue-700 hover:underline`}
              >
                {l.phone}
              </a>
            )}
            {!isMetaTestLead(l) && telHref(l.phone) && (() => {
              const replied = contactMinutes * 60_000;
              return <div className={`${styles.replyActions} mt-1 flex flex-wrap items-center gap-2`}>
                {whatsappAction("inline-flex min-h-11 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-white hover:bg-primary-hover",
                  <><MessageCircle size={14} aria-hidden="true" />{t("lead.whatsapp")}</>)}
                <a href={telHref(l.phone) ?? undefined} onClick={() => markContacted(l)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  <Phone size={14} aria-hidden="true" />{t("lead.call")}</a>
                {first && <span className={`${styles.repliedLine} block w-full text-xs text-slate-500`}>
                  {Number.isFinite(replied) && replied >= 0 ? t("lead.repliedAfter", { time: formatReplyTime(replied / 60_000, locale) }) : t("lead.replied")}
                </span>}
              </div>;
            })()}
            {!isMetaTestLead(l) && l.email && (
              <a href={`mailto:${l.email}`} className="block max-w-64 break-all text-blue-700 hover:underline">
                {l.email}
              </a>
            )}
            {(isMetaTestLead(l) || (!l.phone && !l.email)) && <span className={styles.blank}>—</span>}
          </td>
  );
}
