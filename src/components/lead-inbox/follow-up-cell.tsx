"use client";

import type { ReactNode } from "react";
import { Loader2, MoreHorizontal, Pencil, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { leadName } from "@/components/enquiry-erasure";
import { Status } from "@/components/ui/status";
import type { enquiriesTranslator } from "@/i18n/words";
import type { Lead } from "@/lib/types";
import type { WorkflowStatus } from "@/lib/leads/filters";
import { telHref } from "@/lib/leads/first-reply";
import { isMetaTestLead } from "@/lib/leads/test-lead";
import styles from "../lead-inbox.module.css";

/** A row's follow-up status, the one-tap Became a customer, and the ⋯ menu (replies, Not interested, Edit, Delete). */
export function LeadFollowUpCell({ lead: l, info, current, t, saving, marking, whatsappAction, markContacted, editLead, setCustomer, deleteLead }: {
  lead: Lead; info: { state: string; name: string }; current: WorkflowStatus; t: ReturnType<typeof enquiriesTranslator>; saving: boolean; marking: string | null;
  whatsappAction: (className: string | undefined, content: ReactNode) => ReactNode; markContacted: (lead: Lead) => void;
  editLead: (lead: Lead, trigger: HTMLElement) => void; setCustomer: (lead: Lead, status: WorkflowStatus, previous: WorkflowStatus) => Promise<void>;
  deleteLead: (lead: Lead) => unknown;
}) {
  const { state, name } = info;
  return (
          <td role="cell" className={styles.followUp}><span className={styles.mobileLabel} aria-hidden="true">{t("list.columns.followUp")}</span>
            <div className={styles.followUpCell}>
              <button type="button" className={styles.followUpButton} title={t("lead.followUp", { name: leadName(l) ?? t("lead.fallback") })} aria-label={t("lead.followUpStatus", { name: leadName(l) ?? t("lead.fallback"), status: t(`status.${current}`) })} disabled={saving} onClick={event => editLead(l, event.currentTarget)}>
                <Pencil size={14} aria-hidden="true" />{current === "customer" ? <Status tone="live">{t("status.customer")}</Status> : t(`status.${current}`)}
              </button>
              {current !== "customer" && !isMetaTestLead(l) && (
                <Button type="button" size="sm" variant="outline" className="h-auto min-h-11 max-w-full shrink whitespace-normal py-1.5 text-left" data-product-event="lead.customer" disabled={!!marking || saving}
                  aria-label={t("lead.becameCustomerLabel", { name: leadName(l) ?? t("lead.thisCapital") })} onClick={() => void setCustomer(l, "customer", current)}>
                  {marking === l.id ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <UserCheck size={14} aria-hidden="true" />}{t("lead.becameCustomer")}
                </Button>
              )}
              {/* #1260: on phones the status editor moves into ⋯ (Not interested, Edit). */}
              <details className={styles.more}>
                <summary aria-label={t("lead.moreFor", { name })} title={t("lead.more")}><MoreHorizontal size={18} aria-hidden="true" /></summary>
                <div className={styles.moreMenu}>
                  {/* #1260: once someone isn't waiting, their row shows only Became a customer · ⋯, so the replies live here. */}
                  {state !== "new" && !isMetaTestLead(l) && <>
                    {l.phone && whatsappAction(undefined, t("lead.whatsapp"))}
                    {telHref(l.phone) && <a href={telHref(l.phone) ?? undefined} onClick={() => markContacted(l)}>{t("lead.call")}</a>}
                    {l.email && <a href={`mailto:${l.email}`}>{t("lead.email")}</a>}
                  </>}
                  {current !== "closed" && current !== "customer" && !isMetaTestLead(l) && <button type="button" disabled={!!marking || saving}
                    onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); void setCustomer(l, "closed", current); }}>{t("state.notInterested")}</button>}
                  <button type="button" disabled={saving} onClick={event => { const menu = event.currentTarget.closest("details"); menu?.removeAttribute("open"); editLead(l, menu?.querySelector("summary") ?? event.currentTarget); }}>{t("lead.edit")}</button>
                  <button type="button" className="text-danger" disabled={saving} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); void deleteLead(l); }}>{t("lead.delete")}</button>
                </div>
              </details>
            </div>
          </td>
  );
}
