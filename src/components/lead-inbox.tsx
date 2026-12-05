"use client";

import { enquiriesWaitLine, throttleActive } from "@/lib/campaign/meta-wait";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Loader2, ChevronDown } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EnquiryStatusNotice, leadName, useLeadErasure } from "@/components/enquiry-erasure";
import { useNotices } from "@/i18n/notices";
import { enquiriesTranslator, enquiryAge, type Words } from "@/i18n/words";
import { formatDate } from "@/lib/format";
import { useMounted } from "@/lib/use-mounted";
import type { Lead } from "@/lib/types";
import { useLeadList } from "@/lib/leads/use-lead-list";
import type { WorkflowStatus } from "@/lib/leads/filters";
import { contactedLabel, formatReplyTime, whatsappReplyLink, type ReplyLanguage } from "@/lib/leads/first-reply";
import { replyChoices } from "@/lib/leads/reply-choices";
import { isMetaTestLead } from "@/lib/leads/test-lead";
import { isWaiting } from "@/lib/leads/waiting";
import { leadAnswers } from "@/lib/leads/answers";
import styles from "./lead-inbox.module.css";
import { LeadInboxEmpty, LeadInboxSkeleton } from "@/components/lead-inbox-empty";
import { LeadDetailPane } from "@/components/lead-inbox/detail-pane";
import { LeadReplyDialog } from "@/components/lead-inbox/reply-dialog";
import { useWide, initials } from "@/components/lead-inbox/use-wide";
import { LeadToolbar } from "@/components/lead-inbox/toolbar";
import { FollowUpEditor } from "@/components/lead-inbox/follow-up-editor";
import { NoEnquiriesCard } from "@/components/lead-inbox/empty-card";
import { LeadContactCell } from "@/components/lead-inbox/contact-cell";
import { LeadFollowUpCell } from "@/components/lead-inbox/follow-up-cell";
import { useLeadSync } from "@/components/lead-inbox/use-lead-sync";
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
}: {
  businessName: string;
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
  const [status, setStatus] = useState("all");
  // On a phone the three selects sit behind one Filter button (#376).
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = [contactFilter !== "all", status !== "all", sort !== "newest"].filter(Boolean).length;
  const [selected, setSelected] = useState<Lead | null>(null);
  const [draftStatus, setDraftStatus] = useState<WorkflowStatus>("new");
  const [draftNote, setDraftNote] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { status: WorkflowStatus; note: string }>>({});
  const [confirmed, setConfirmed] = useState<Record<string, { status: WorkflowStatus; note: string }>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [marking, setMarking] = useState<string | null>(null);
  const [customerNotice, setCustomerNotice] = useState<{ lead: Lead; previous: WorkflowStatus; status: WorkflowStatus; undone?: boolean } | null>(null);
  const syncStorageKey = syncScope ? `lead-sync:${syncScope}` : null;
  const editorField = useRef<HTMLSelectElement>(null);
  const editorTrigger = useRef<HTMLElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  useEffect(() => { editorField.current?.focus(); }, [selected?.id]);
  // #1260: Waiting (default when anyone waits) · All (search and filters) · Customers.
  const [view, setView] = useState<InboxView>(summary?.waiting ? "waiting" : "all");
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
  const [deleteLead, confirmDialog] = useLeadErasure(setError, (lead) => {
    if (selected?.id === lead.id) setSelected(null);
    page.refresh();
  });
  // A row the owner just contacted stays in Waiting this visit, showing 'Contacted in …'.
  const leads = view === "waiting" ? page.leads.filter((lead) => isWaiting(lead, openedAt) || contactedAt[`${lead.business_id}:${lead.id}`]) : page.leads;
  const contactedNow = page.leads.filter((lead) => isWaiting(lead, openedAt) && contactedAt[`${lead.business_id}:${lead.id}`]).length;
  const waiting = summary?.waiting == null ? null : Math.max(0, summary.waiting - (view === "waiting" ? contactedNow : 0));
  // #1149: Meta's test leads are listed (labelled) but not counted; the server's total leaves them out too.
  const realShown = leads.filter((lead) => !isMetaTestLead(lead)).length;
  const mounted = useMounted();
  const dirty = selected && (draftStatus !== (selected.workflow_status ?? "new") || draftNote !== (selected.follow_up_note ?? ""));

  const hasFilters = view === "all" && Boolean(query || contactFilter !== "all" || status !== "all");
  function clearFilters() {
    setQuery("");
    setContactFilter("all");
    setStatus("all");
  }

  const draftKey = (lead: Lead) => `${lead.business_id}:${lead.id}`;
  function rememberDraft() {
    if (!selected) return;
    const key = draftKey(selected);
    if (draftStatus !== (selected.workflow_status ?? "new") || draftNote !== (selected.follow_up_note ?? "")) {
      setDrafts(current => ({ ...current, [key]: { status: draftStatus, note: draftNote } }));
    } else if (drafts[key]) {
      setDrafts(current => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  }

  function editLead(lead: Lead, trigger: HTMLElement) {
    if (selected?.id === lead.id) { editorField.current?.focus(); return; }
    rememberDraft();
    editorTrigger.current = trigger;
    const key = draftKey(lead);
    const existing = drafts[key];
    const savedRow = confirmed[key];
    const current = savedRow ? { ...lead, workflow_status: savedRow.status, follow_up_note: savedRow.note } : lead;
    setSelected(current);
    setDraftStatus(existing?.status ?? current.workflow_status ?? "new");
    setDraftNote(existing?.note ?? current.follow_up_note ?? "");
    setSaveError(null);
    setSaved(false);
  }

  function closeEditor() {
    rememberDraft();
    setSelected(null);
    if (editorTrigger.current?.isConnected) editorTrigger.current.focus();
    else searchField.current?.focus();
  }

  async function saveFollowUp(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || saving) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const response = await fetch(`/api/leads/${selected.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflow_status: draftStatus, follow_up_note: draftNote }),
      });
      const data = await response.json() as { lead?: Lead };
      if (!response.ok || data.lead?.id !== selected.id || data.lead.business_id !== selected.business_id) throw new Error("save-mismatch");
      const savedRow = { status: data.lead.workflow_status ?? "new", note: data.lead.follow_up_note ?? "" };
      setSelected(data.lead);
      setDraftStatus(savedRow.status);
      setDraftNote(savedRow.note);
      setConfirmed(current => ({ ...current, [draftKey(selected)]: savedRow }));
      setDrafts(current => {
        const next = { ...current };
        delete next[draftKey(selected)];
        return next;
      });
      setSaved(true);
      page.refresh();
    } catch {
      setSaveError(tn("enquiries.followUpSaveFailed"));
    } finally {
      setSaving(false);
    }
  }

  const statusOf = (lead: Lead): WorkflowStatus => confirmed[draftKey(lead)]?.status ?? lead.workflow_status ?? "new";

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

  // Render a deterministic absolute date on the server and first client render
  // (same string on both sides = no hydration mismatch), then upgrade to the
  // friendlier relative "2h ago" once mounted on the client.
  function whenLabel(createdTime: string | null): string {
    if (!createdTime) return "—";
    if (mounted) return enquiryAge(t, createdTime, now) || formatDate(createdTime);
    return formatDate(createdTime) || "—";
  }

  function rowInfo(l: Lead) {
    const first = firstContact(l);
    const contactMinutes = first ? (Date.parse(first) - Date.parse(l.created_time ?? l.created_at)) / 60_000 : NaN;
    const current = statusOf(l);
    // #1260: one state word per row: New → Contacted in {m} → Customer.
    // #1819: Meta's test lead isn't someone waiting (the counts leave it out), so it says what it is.
    const state = isMetaTestLead(l) ? "test" : current === "customer" ? "customer" : current === "closed" ? "closed" : first ? "contacted" : current === "new" ? "new" : "other";
    const stateLabel = state === "test" ? t("state.test") : state === "new" ? t("status.new") : state === "contacted" ? contactedLabel(contactMinutes, words) : state === "closed" ? t("state.notInterested") : t(`status.${current}`);
    // #1819: no WhatsApp/Call line and no Became a customer, so ⋯ sits on the name row instead of alone on a line.
    const noActions = state === "test" || state === "customer" || (state === "new" && !l.phone);
    const city = isMetaTestLead(l) ? null : l.city;
    const meta = [l.created_time ? whenLabel(l.created_time) : null, l.source === "whatsapp_manual" ? t("lead.whatsappChat") : l.form_name || null, city].filter(Boolean).join(" · ");
    const choices = replyChoices({ leadName: leadName(l), businessName, offer, vertical, language, contacted: Boolean(first), ownPhotos });
    const replyText = choices.texts[0] ?? "";
    const whatsapp = isMetaTestLead(l) || !replyText ? null : whatsappReplyLink(l.phone, replyText);
    return { first, contactMinutes, current, state, stateLabel, meta, name: leadName(l) ?? t("lead.this"), choices, replyText, whatsapp, noActions };
  }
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
        <h2 className="text-lg font-semibold text-slate-900">
          {title ?? t("title")}{" "}
          <span className="font-normal text-slate-400">({view === "all" || allTotal === undefined ? page.total : allTotal})</span>
        </h2>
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

      {view === "all" && <LeadToolbar t={t} query={query} setQuery={setQuery} contactFilter={contactFilter} setContactFilter={setContactFilter} status={status} setStatus={setStatus}
        sort={sort} setSort={setSort} filtersOpen={filtersOpen} setFiltersOpen={setFiltersOpen} activeFilters={activeFilters} hasFilters={hasFilters} realShown={realShown}
        total={page.total} loading={page.loading} showClear={leads.length > 0} onClear={clearFilters} searchField={searchField} />}

      {selected && <FollowUpEditor lead={selected} t={t} dirty={Boolean(dirty)} saving={saving} saved={saved} saveError={saveError} draftStatus={draftStatus} setDraftStatus={setDraftStatus}
        draftNote={draftNote} setDraftNote={setDraftNote} setSaved={setSaved} editorField={editorField} onSubmit={saveFollowUp} onClose={closeEditor} />}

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
                    <span className={styles.avatar} aria-hidden="true">{initials(leadName(l))}</span>
                    {wide ? <button type="button" className={styles.name} aria-pressed={selectedLead?.id === l.id} onClick={() => setPickedId(l.id)}>{leadName(l) ?? "—"}</button>
                      : <span className={styles.name}>{leadName(l) ?? "—"}</span>}
                    <span className={styles.rowState} data-state={state}>{stateLabel}</span>
                    {meta && <span className={styles.rowMeta}>{meta}</span>}
                  </td>
                  <LeadContactCell lead={l} info={info} t={t} locale={words?.locale} whatsappAction={(className, content) => whatsappAction(l, info, className, content)} markContacted={markContacted} />
                  <td role="cell" className={styles.desktopOnly}><span className={styles.mobileLabel} aria-hidden="true">{t("list.columns.city")}</span>{(isMetaTestLead(l) ? null : l.city) ?? <span className={styles.blank}>—</span>}</td>
                  <td role="cell" className={styles.desktopOnly}><span className={styles.mobileLabel} aria-hidden="true">{t("list.columns.form")}</span>{l.form_name || (l.source === "whatsapp_manual" ? t("lead.whatsappAdded") : "—")}</td>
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
      <LeadReplyDialog lead={replyLead} info={replyInfo} t={t} onContacted={markContacted} onClose={() => setReplyLeadId(null)} />
      {page.nextCursor && <Button variant="outline" disabled={page.loading} onClick={page.loadMore}>{page.loading ? <Loader2 size={16} className="animate-spin" /> : <ChevronDown size={16} />}{t("list.loadMore")}</Button>}
    </div>
  );
}
