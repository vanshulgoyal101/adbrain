"use client";

import type { FormEvent, Ref } from "react";
import { Loader2, Save, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { leadName } from "@/components/enquiry-erasure";
import type { enquiriesTranslator } from "@/i18n/words";
import type { Lead } from "@/lib/types";
import { workflowStatuses, type WorkflowStatus } from "@/lib/leads/filters";
import styles from "../lead-inbox.module.css";

/** The follow-up form for one enquiry: a status and a note, saved with one PATCH. */
export function FollowUpEditor({ lead, t, dirty, saving, saved, saveError, draftStatus, setDraftStatus, draftNote, setDraftNote, setSaved, editorField, onSubmit, onClose }: {
  lead: Lead; t: ReturnType<typeof enquiriesTranslator>; dirty: boolean; saving: boolean; saved: boolean; saveError: string | null;
  draftStatus: WorkflowStatus; setDraftStatus: (status: WorkflowStatus) => void; draftNote: string; setDraftNote: (note: string) => void;
  setSaved: (saved: boolean) => void; editorField: Ref<HTMLSelectElement>; onSubmit: (event: FormEvent) => void; onClose: () => void;
}) {
  return (
      <form className={styles.editor} aria-label={t("editor.label")} onSubmit={onSubmit}>
        <div className={styles.editorHeading}><div><h3>{t("editor.heading", { name: leadName(lead) ?? t("lead.unnamed") })}</h3>{dirty && <p role="status" className="text-xs text-amber-800">{t("editor.unsaved")}</p>}</div><button type="button" aria-label={t("editor.close")} title={t("editor.close")} disabled={saving} onClick={onClose}><X size={18} /></button></div>
        <label>{t("editor.status")}<select ref={editorField} value={draftStatus} disabled={saving} onChange={event => { setDraftStatus(event.target.value as WorkflowStatus); setSaved(false); }}>
          {workflowStatuses.map(value => <option key={value} value={value}>{t(`status.${value}`)}</option>)}
        </select></label>
        <label>{t("editor.note")}<textarea rows={4} maxLength={2000} value={draftNote} disabled={saving} onChange={event => { setDraftNote(event.target.value); setSaved(false); }} /></label>
        <div className={styles.editorActions}><span>{draftNote.length}/2000</span><Button type="submit" data-product-event="lead.follow_up" size="sm" disabled={saving}>{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}{t("editor.save")}</Button></div>
        {saveError && <Alert variant="error">{saveError}</Alert>}
        <div role="status">{saved && <Alert variant="success">{t("editor.saved")}</Alert>}</div>
      </form>
  );
}
