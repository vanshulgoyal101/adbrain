"use client";

import { enquiriesWaitLine, throttleActive } from "@/lib/campaign/meta-wait";
import { useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Loader2, ChevronDown } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EnquiryStatusNotice, leadName, useLeadErasure } from "@/components/enquiry-erasure";
import { useNotices } from "@/i18n/notices";
import { enquiriesTranslator, type Words } from "@/i18n/words";
import { useMounted } from "@/lib/use-mounted";
import type { Lead } from "@/lib/types";
import { useLeadList } from "@/lib/leads/use-lead-list";
import type { WorkflowStatus } from "@/lib/leads/filters";
import type { InboxUrlFilters } from "@/lib/leads/inbox-url";
import { useInboxFilters } from "@/components/lead-inbox/use-inbox-filters";
import { formatReplyTime, type ReplyLanguage } from "@/lib/leads/first-reply";
import { isMetaTestLead } from "@/lib/leads/test-lead";
import { isWaiting } from "@/lib/leads/waiting";
import { leadAnswers } from "@/lib/leads/answers";
import styles from "./lead-inbox.module.css";

// Opens on a tap on Reply: its dialog code loads then, not with the list.
const LeadReplyDialog = dynamic(() => import("@/components/lead-inbox/reply-dialog").then((m) => m.LeadReplyDialog), { ssr: false });
import { LeadInboxEmpty, LeadInboxSkeleton } from "@/components/lead-inbox-empty";
import { LeadDetailPane } from "@/components/lead-inbox/detail-pane";
import { useWide, initials } from "@/components/lead-inbox/use-wide";
import { LeadToolbar } from "@/components/lead-inbox/toolbar";
import { FollowUpEditor } from "@/components/lead-inbox/follow-up-editor";
import { NoEnquiriesCard } from "@/components/lead-inbox/empty-card";
import { LeadContactCell } from "@/components/lead-inbox/contact-cell";
import { LeadFollowUpCell } from "@/components/lead-inbox/follow-up-cell";
import { enquiryWhenLabel, leadRowInfo } from "@/components/lead-inbox/row-info";
import { useLeadEditor } from "@/components/lead-inbox/use-lead-editor";
import { useLeadSync } from "@/components/lead-inbox/use-lead-sync";
import { useBulkStatus } from "@/components/lead-inbox/use-bulk-status";
import { LeadBulkBar } from "@/components/lead-inbox/bulk-bar";
import { groupAskedAgain } from "@/lib/leads/asked-again";
import { LeadSyncStatus } from "@/components/lead-sync-status";
import { readSyncTime } from "@/lib/campaign/campaigns-memory";

type InboxView = "waiting" | "all" | "customers";

export function LeadInbox({
  businessName,
  offer = null,
  language = "en",
  vertical = null,
  ownPhotos = false,
  initialLeads,
  initialTotal = initialLeads.filter((lead) => !isMetaTestLead(lead)).length,
  initialNextCursor = null,
  metaReady,
  syncScope,
  title,
  summary = null,
  allTotal,
  offerAlerts = false,
  chatsEmpty = false,
  addEnquiryFor = null,
  metaWaitUntil = null,
  words,
  campaigns = [],
  initialFilters = { status: "all", campaign: "" },
}: {
  businessName: string;
  /** #3315: the business's campaigns for the campaign filter, and the filters the address carried. */
  campaigns?: { id: string; name: string }[];
  initialFilters?: InboxUrlFilters;
  /** #1049: the business's first offer and language, for the pre-filled first WhatsApp reply. */
  offer?: string | null;
  language?: ReplyLanguage;
  /** #1945: the business type; a pilot segment's "WhatsApp them" offers its 3 first replies, then 2 follow-ups. */
  vertical?: string | null;
  /** #1945/#1617: the owner has their own photos, so interiors may offer to share them. */
  ownPhotos?: boolean;
  initialLeads: Lead[];
  initialTotal?: number;
  initialNextCursor?: string | null;
  metaReady: boolean;
  syncScope?: string;
  /** #1223/#1835: "Form enquiries" when WhatsApp chats are shown above and none is logged here. */
  title?: string;
  /** #1260: people waiting for a first contact, and the 30-day median minutes to contact (null under 3). */
  summary?: { waiting: number | null; replyMinutes: number | null } | null;
  /** #1260: every enquiry, for the heading while Waiting or Customers is shown (the first page may be New only). */
  allTotal?: number;
  /** #1260: WhatsApp alerts (#701) can be turned on here and aren't yet, so the empty state offers them. */
  offerAlerts?: boolean;
  /** #1597: the page found no WhatsApp chat or logged enquiry either; with no form enquiry, one block replaces the inbox. */
  chatsEmpty?: boolean;
  /** #1597: a WhatsApp campaign the empty block's 'Add an enquiry' logs to. */
  addEnquiryFor?: { campaignId: string; spend: number; enquiries: number } | null;
  /** #1838: until when Meta asked us to wait; checks (on open and Check now) don't call Meta until then. */
  metaWaitUntil?: string | null;
  /** #1438: the page's words in the owner's language (#798 statuses in owners' words); English without. */
  words?: Words<"enquiries">;
}) {
  const tn = useNotices();
  const t = useMemo(() => enquiriesTranslator(words), [words]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [contactFilter, setContactFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const { status, setStatus, campaign, setCampaign } = useInboxFilters(initialFilters);
  // On a phone the three selects sit behind one Filter button (#376).
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = [contactFilter !== "all", status !== "all", Boolean(campaign), sort !== "newest"].filter(Boolean).length;
  const [marking, setMarking] = useState<string | null>(null);
  const [customerNotice, setCustomerNotice] = useState<{ lead: Lead; previous: WorkflowStatus; status: WorkflowStatus; undone?: boolean } | null>(null);
  const syncStorageKey = syncScope ? `lead-sync:${syncScope}` : null;
  const searchField = useRef<HTMLInputElement>(null);
  // #1260: Waiting (default when anyone waits) · All (search and filters) · Customers.
  const [view, setView] = useState<InboxView>(summary?.waiting && initialFilters.status === "all" && !initialFilters.campaign ? "waiting" : "all");
  const [openedAt] = useState(() => Date.now());
  const [emptyOnArrival] = useState(() => chatsEmpty && initialLeads.length === 0 && (allTotal ?? 0) === 0);
  const wide = useWide();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [contactedAt, setContactedAt] = useState<Record<string, string>>({});
  // #1945: the enquiry whose reply sheet is open.
  const [replyLeadId, setReplyLeadId] = useState<string | null>(null);
  const page = useLeadList({ leads: initialLeads, total: initialTotal, nextCursor: initialNextCursor }, view === "all"
    ? { query, status, contact: contactFilter, sort }
    : { query: "", status: view === "waiting" ? "new" : "customer", contact: "all", sort: "newest" });
  const { selected, setSelected, draftStatus, setDraftStatus, draftNote, setDraftNote, saving, saveError, saved, setSaved, editorField, dirty, draftKey, editLead, closeEditor, saveFollowUp, statusOf, setConfirmed } = useLeadEditor({ refresh: page.refresh, tn, searchField });
  const [deleteLead, confirmDialog] = useLeadErasure(setError, (lead) => {
    if (selected?.id === lead.id) setSelected(null);
    page.refresh();
  });
  const bulk = useBulkStatus({ refresh: page.refresh, nameOf: (lead) => leadName(lead) ?? t("lead.unnamed") });
  // A row the owner just contacted stays in Waiting this visit, showing 'Contacted in …'.
  // TODO(#3315): the campaign filter works on the loaded pages; the server query (get_lead_page) has no campaign argument yet.
  const byCampaign = view === "all" && campaign ? page.leads.filter((lead) => lead.campaign_id === campaign) : page.leads;
  const visible = view === "waiting" ? page.leads.filter((lead) => isWaiting(lead, openedAt) || contactedAt[`${lead.business_id}:${lead.id}`]) : byCampaign;
  const { leads, askedCount } = useMemo(() => groupAskedAgain(visible), [visible]);
  const contactedNow = page.leads.filter((lead) => isWaiting(lead, openedAt) && contactedAt[`${lead.business_id}:${lead.id}`]).length;
  const waiting = summary?.waiting == null ? null : Math.max(0, summary.waiting - (view === "waiting" ? contactedNow : 0));
  // #1149: Meta's test leads are listed (labelled) but not counted; the server's total leaves them out too.
  const realShown = leads.filter((lead) => !isMetaTestLead(lead)).length;
  const mounted = useMounted();

  const hasFilters = view === "all" && Boolean(query || contactFilter !== "all" || status !== "all" || campaign);
  function clearFilters() {
    setQuery("");
    setContactFilter("all");
    setStatus("all");
    setCampaign("");
  }



  // #1049: the first time the owner reached out from the card (this session's tap, else the saved one).
  const firstContact = (lead: Lead) => lead.first_contacted_at ?? contactedAt[draftKey(lead)] ?? null;
  function markContacted(lead: Lead) {
    // #1140: only a still-new enquiry gets a first reply time (the server does the same).
    if (firstContact(lead) || statusOf(lead) !== "new") return;
    setContactedAt(current => ({ ...current, [draftKey(lead)]: new Date().toISOString() }));
    // keepalive: the tap leaves for WhatsApp or the dialer, and the record still has to land.
    void fetch(`/api/leads/${lead.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contacted: true }), keepalive: true,
    }).catch(() => undefined);
  }

  /** #798: one tap marks an enquiry as a customer, or (#1260) not interested; Undo puts the old status back; notes are kept. */
  async function setCustomer(lead: Lead, status: WorkflowStatus, previous: WorkflowStatus, undo = false) {
    if (marking) return;
    setMarking(lead.id);
    try {
      const response = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workflow_status: status }),
      });
      const data = await response.json() as { lead?: Lead };
      if (!response.ok || data.lead?.id !== lead.id || data.lead.business_id !== lead.business_id) throw new Error("save-mismatch");
      const savedRow = { status: data.lead.workflow_status ?? status, note: data.lead.follow_up_note ?? "" };
      setConfirmed(current => ({ ...current, [draftKey(lead)]: savedRow }));
      if (selected?.id === lead.id) { setSelected(data.lead); setDraftStatus(savedRow.status); }
      setCustomerNotice({ lead, previous, status, undone: undo });
      page.refresh();
    } catch {
      setError(tn("enquiries.saveOffline"));
    } finally {
      setMarking(null);
    }
  }

  const { syncing, notice, warning, syncedAt, syncId, sync } = useLeadSync({ metaReady, syncStorageKey, metaWaitUntil, words, t, tn, refresh: page.refresh, setError });

  const now = new Date();
  const lastSync = syncedAt ?? (mounted && syncStorageKey ? readSyncTime(syncStorageKey) : 0);

  const whenLabel = (createdTime: string | null) => enquiryWhenLabel(t, createdTime, mounted, now);

  const campaignNames = new Map(campaigns.map((c) => [c.id, c.name]));
  const rowInfo = (l: Lead) => leadRowInfo(l, { first: firstContact(l), current: statusOf(l), whenLabel, t, words, businessName, offer, vertical, language, ownPhotos, askedCount: askedCount[l.id], campaignName: campaignNames.get(l.campaign_id ?? "") });
  // #1945: one generic reply opens WhatsApp straight away; a segment's choices open the sheet first.
  function whatsappAction(l: Lead, info: ReturnType<typeof rowInfo>, className: string | undefined, content: ReactNode) {
    if (!info.whatsapp) return null;
    if (info.choices.kind === "generic") {
      return <a href={info.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => markContacted(l)} className={className}>{content}</a>;
    }
    return <button type="button" aria-haspopup="dialog" className={className}
      onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setReplyLeadId(l.id); }}>{content}</button>;
  }
  const replyLead = replyLeadId ? leads.find((lead) => lead.id === replyLeadId) ?? null : null;
  const replyInfo = replyLead ? rowInfo(replyLead) : null;
  const selectedLead = wide ? leads.find((lead) => lead.id === pickedId) ?? leads[0] ?? null : null;
  const detail = selectedLead ? rowInfo(selectedLead) : null;
  const answers = selectedLead && !isMetaTestLead(selectedLead) ? leadAnswers(selectedLead.field_data) : [];

  // #1597: no enquiries anywhere; #1810: decided from the unfiltered first load, never from a tab's filtered result.
  if (emptyOnArrival && page.total === 0 && leads.length === 0 && !page.loading && !page.error) {
    return <LeadInboxEmpty metaReady={metaReady} offerAlerts={offerAlerts} addEnquiryFor={addEnquiryFor} words={words} />;
  }

  return (
    <div className={styles.inbox}>
      {!metaReady && (
        <Alert variant="warning">
          {t.rich("sync.notConnected", { link: (chunks) => <Link href="/settings" className="inline-flex min-h-11 items-center font-semibold underline">{chunks}</Link> })}
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          {title ?? t("title")}{" "}
          <span className="font-normal text-slate-400">({view === "all" || allTotal === undefined ? page.total : allTotal})</span>
        </h2>
        {leads.length > 0 && !bulk.selecting && <Button size="sm" variant="outline" onClick={bulk.start}>{t("bulk.select")}</Button>}
      </div>
      {metaReady && <LeadSyncStatus t={t} syncing={syncing} lastSync={lastSync} now={now} keepChecking={Boolean(syncId)} onCheck={() => void sync(true)} />}
      {metaReady && mounted && throttleActive(metaWaitUntil, now) && <p className="-mt-2 text-xs text-slate-600">{enquiriesWaitLine(lastSync ? now.getTime() - lastSync : Date.parse(metaWaitUntil) - now.getTime(), words)}</p>}

      {waiting !== null && <p className={styles.summary}>
        {waiting === 0 ? t("summary.nobody") : t("summary.waiting", { count: waiting })}
        {summary?.replyMinutes != null && ` ${t("summary.replyTime", { time: formatReplyTime(summary.replyMinutes, words?.locale) })}`}
      </p>}
      <div className={styles.views} role="group" aria-label={t("view.label")}>
        {(["waiting", "all", "customers"] as const).map((option) => (
          <button key={option} type="button" aria-pressed={view === option} onClick={() => { setView(option); setFiltersOpen(false); }}>{t(`view.${option}`)}</button>
        ))}
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      {confirmDialog}
      {customerNotice && <EnquiryStatusNotice notice={customerNotice} marking={!!marking} words={words} onUndo={() => void setCustomer(customerNotice.lead, customerNotice.previous, customerNotice.previous, true)} />}
      {/* #847: sync results are news, not alarms; the list below stays usable either way. */}
      <p aria-live="polite" className={warning || notice ? "text-sm text-slate-600" : "sr-only"}>{warning ?? notice}</p>
      {page.error && <Alert variant="error">{page.error} <button type="button" onClick={page.refresh}>{t("list.retry")}</button></Alert>}

      {view === "all" && <LeadToolbar t={t} query={query} setQuery={setQuery} contactFilter={contactFilter} setContactFilter={setContactFilter} status={status} setStatus={setStatus} campaign={campaign} setCampaign={setCampaign} campaigns={campaigns}
        sort={sort} setSort={setSort} filtersOpen={filtersOpen} setFiltersOpen={setFiltersOpen} activeFilters={activeFilters} hasFilters={hasFilters} realShown={realShown}
        total={campaign ? realShown : page.total} loading={page.loading} showClear={leads.length > 0} onClear={clearFilters} searchField={searchField} exportHref={`/api/leads/export?${new URLSearchParams({ query: query.trim(), status, contact: contactFilter, ...(campaign ? { campaign } : {}) })}`} />}

      {selected && <FollowUpEditor lead={selected} t={t} dirty={Boolean(dirty)} saving={saving} saved={saved} saveError={saveError} draftStatus={draftStatus} setDraftStatus={setDraftStatus}
        draftNote={draftNote} setDraftNote={setDraftNote} setSaved={setSaved} editorField={editorField} onSubmit={saveFollowUp} onClose={closeEditor} />}

      {bulk.selecting && <LeadBulkBar t={t} count={bulk.picked.size} status={bulk.status} setStatus={bulk.setStatus} applying={bulk.applying} result={bulk.result}
        onApply={() => void bulk.apply(page.leads)} onClear={bulk.clear} onDone={bulk.stop} />}

      {page.error && leads.length === 0 ? null : page.loading && leads.length === 0 ? <LeadInboxSkeleton label={t("list.loadingLabel")} /> : leads.length === 0 && view === "waiting" ? (
        <div className={styles.empty}><h3>{t("summary.nobody")}</h3><Button variant="outline" onClick={() => setView("all")}>{t("empty.seeAll")}</Button></div>
      ) : leads.length === 0 && view === "customers" ? (
        <div className={styles.empty}><h3>{t("empty.noCustomers")}</h3><p className="text-sm text-slate-500">{t("empty.customersHint")}</p></div>
      ) : leads.length === 0 && !hasFilters ? (
        <NoEnquiriesCard t={t} offerAlerts={offerAlerts} />
      ) : leads.length === 0 ? (
        <div className={styles.empty}><h3>{t("empty.noMatch")}</h3><Button variant="outline" onClick={clearFilters}>{t("list.clearFilters")}</Button></div>
      ) : (
        <div className={styles.panes}>
        <div className={styles.listPane}>
          <table role="table" aria-label={t("list.table")} className={styles.table}>
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">{t("list.columns.name")}</th>
                <th className="px-4 py-2 font-medium">{t("list.columns.contact")}</th>
                <th className="px-4 py-2 font-medium">{t("list.columns.city")}</th>
                <th className="px-4 py-2 font-medium">{t("list.columns.form")}</th>
                <th className="px-4 py-2 font-medium">{t("list.columns.when")}</th>
                <th className="px-4 py-2 font-medium">{t("list.columns.followUp")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((l) => {
                const info = rowInfo(l);
                const { state, stateLabel, meta, noActions } = info;
                return (
                <tr role="row" key={l.id} className="hover:bg-slate-50" data-lead={l.id} data-state={state} data-actions={noActions ? "none" : undefined} data-selected={selectedLead?.id === l.id || undefined}>
                  <td role="cell" className={styles.person}>
                    {bulk.selecting
                      ? <label className={styles.pick}><input type="checkbox" checked={bulk.picked.has(l.id)} onChange={() => bulk.toggle(l.id)} aria-label={t("bulk.pick", { name: leadName(l) ?? t("lead.unnamed") })} /></label>
                      : <span className={styles.avatar} aria-hidden="true">{initials(leadName(l))}</span>}
                    {wide ? <button type="button" className={styles.name} aria-pressed={selectedLead?.id === l.id} onClick={() => setPickedId(l.id)}>{leadName(l) ?? "—"}</button>
                      : <span className={styles.name}>{leadName(l) ?? "—"}</span>}
                    <span className={styles.rowState} data-state={state}>{stateLabel}</span>
                    {meta && <span className={styles.rowMeta}>{meta}</span>}
                  </td>
                  <LeadContactCell lead={l} info={info} t={t} locale={words?.locale} whatsappAction={(className, content) => whatsappAction(l, info, className, content)} markContacted={markContacted} />
                  <td role="cell" className={styles.desktopOnly}><span className={styles.mobileLabel} aria-hidden="true">{t("list.columns.city")}</span>{(isMetaTestLead(l) ? null : l.city) ?? <span className={styles.blank}>—</span>}</td>
                  <td role="cell" className={styles.desktopOnly}><span className={styles.mobileLabel} aria-hidden="true">{t("list.columns.form")}</span>{campaignNames.get(l.campaign_id ?? "") || l.form_name || (l.source === "whatsapp_manual" ? t("lead.whatsappAdded") : "—")}</td>
                  <td role="cell" className={`${styles.desktopOnly} text-slate-500`}>
                    <span className={styles.mobileLabel} aria-hidden="true">{t("list.columns.received")}</span>
                    {whenLabel(l.created_time) || <span className={styles.blank}>—</span>}
                  </td>
                  <LeadFollowUpCell lead={l} info={info} current={statusOf(l)} t={t} saving={saving} marking={marking}
                    whatsappAction={(className, content) => whatsappAction(l, info, className, content)} markContacted={markContacted} editLead={editLead} setCustomer={setCustomer} deleteLead={deleteLead} />
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {selectedLead && detail && <LeadDetailPane lead={selectedLead} detail={detail} answers={answers} t={t} saving={saving} marking={!!marking}
          whatsappAction={(className, content) => whatsappAction(selectedLead, detail, className, content)} markContacted={markContacted} setCustomer={setCustomer} deleteLead={deleteLead} />}
        </div>
      )}
      {replyInfo && <LeadReplyDialog lead={replyLead} info={replyInfo} t={t} onContacted={markContacted} onClose={() => setReplyLeadId(null)} />}
      {page.nextCursor && <Button variant="outline" disabled={page.loading} onClick={page.loadMore}>{page.loading ? <Loader2 size={16} className="animate-spin" /> : <ChevronDown size={16} />}{t("list.loadMore")}</Button>}
    </div>
  );
}
