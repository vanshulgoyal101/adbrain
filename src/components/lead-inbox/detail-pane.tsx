"use client";

import type { ReactNode } from "react";
import { MessageCircle, Phone, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { leadName } from "@/components/enquiry-erasure";
import type { enquiriesTranslator } from "@/i18n/words";
import type { Lead } from "@/lib/types";
import { telHref } from "@/lib/leads/first-reply";
import type { WorkflowStatus } from "@/lib/leads/filters";
import type { replyChoices } from "@/lib/leads/reply-choices";
import { isMetaTestLead } from "@/lib/leads/test-lead";
import { initials } from "@/components/lead-inbox/use-wide";
import styles from "../lead-inbox.module.css";

export type LeadDetailInfo = {
  name: string; state: string; stateLabel: string; meta: string; first: string | null | undefined; current: WorkflowStatus;
  whatsapp: string | null; choices: ReturnType<typeof replyChoices>; replyText: string;
};

/** The wide-screen detail pane for the selected enquiry (#1260). */
export function LeadDetailPane({ lead, detail, answers, t, saving, marking, whatsappAction, markContacted, setCustomer, deleteLead }: {
  lead: Lead; detail: LeadDetailInfo; answers: { question: string; answer: string }[];
  t: ReturnType<typeof enquiriesTranslator>; saving: boolean; marking: boolean;
  whatsappAction: (className: string | undefined, content: ReactNode) => ReactNode;
  markContacted: (lead: Lead) => void;
  setCustomer: (lead: Lead, status: WorkflowStatus, previous: WorkflowStatus) => Promise<unknown> | void;
  deleteLead: (lead: Lead) => Promise<unknown> | void;
}) {
  return (
    <aside className={styles.detail} aria-label={t("lead.from", { name: detail.name })}>
      <div className={styles.detailHead}>
        <span className={styles.detailAvatar} aria-hidden="true">{initials(leadName(lead))}</span>
        <div className="min-w-0">
          <h3>{leadName(lead) ?? t("lead.unnamed")}</h3>
          <p><span className={styles.detailState} data-state={detail.state}>{detail.stateLabel}</span>{detail.meta && ` · ${detail.meta}`}</p>
        </div>
      </div>
      {!isMetaTestLead(lead) && detail.state !== "customer" && <div className="flex flex-wrap gap-2">
        {whatsappAction("inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover",
          <><MessageCircle size={16} aria-hidden="true" />{t("lead.whatsapp")}</>)}
        {telHref(lead.phone) && <a href={telHref(lead.phone) ?? undefined} onClick={() => markContacted(lead)}
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-800 hover:bg-slate-50">
          <Phone size={16} aria-hidden="true" />{t("lead.call")}</a>}
        {detail.first && <Button type="button" variant="outline" className="min-h-11" data-product-event="lead.customer" disabled={marking || saving}
          onClick={() => void setCustomer(lead, "customer", detail.current)}><UserCheck size={16} aria-hidden="true" />{t("lead.becameCustomer")}</Button>}
      </div>}
      {detail.whatsapp && detail.choices.kind === "generic" && detail.state !== "customer" && <section>
        <h4>{t("lead.opensWith")}</h4>
        <p className={styles.detailMessage}>{detail.replyText}</p>
      </section>}
      {answers.length > 0 && <section>
        <h4>{t("lead.answers")}</h4>
        <dl className={styles.answers}>{answers.map(({ question, answer }) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
      </section>}
      <div><Button type="button" variant="danger" size="sm" className="min-h-11" disabled={saving} onClick={() => void deleteLead(lead)}>{t("lead.delete")}</Button></div>
    </aside>
  );
}
