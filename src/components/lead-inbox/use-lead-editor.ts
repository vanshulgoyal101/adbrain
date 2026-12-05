import { useEffect, useRef, useState, type RefObject } from "react";
import { useNotices } from "@/i18n/notices";
import type { Lead } from "@/lib/types";
import type { WorkflowStatus } from "@/lib/leads/filters";

type Notices = ReturnType<typeof useNotices>;

/** The enquiry editor: which lead is open, its unsaved edits, and saving the follow-up. */
export function useLeadEditor({ refresh, tn, searchField }: { refresh: () => void; tn: Notices; searchField: RefObject<HTMLInputElement | null> }) {
  const [selected, setSelected] = useState<Lead | null>(null);
  const [draftStatus, setDraftStatus] = useState<WorkflowStatus>("new");
  const [draftNote, setDraftNote] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { status: WorkflowStatus; note: string }>>({});
  const [confirmed, setConfirmed] = useState<Record<string, { status: WorkflowStatus; note: string }>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const editorField = useRef<HTMLSelectElement>(null);
  const editorTrigger = useRef<HTMLElement>(null);
  useEffect(() => { editorField.current?.focus(); }, [selected?.id]);
  const dirty = selected && (draftStatus !== (selected.workflow_status ?? "new") || draftNote !== (selected.follow_up_note ?? ""));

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
      refresh();
    } catch {
      setSaveError(tn("enquiries.followUpSaveFailed"));
    } finally {
      setSaving(false);
    }
  }

  const statusOf = (lead: Lead): WorkflowStatus => confirmed[draftKey(lead)]?.status ?? lead.workflow_status ?? "new";

  return {
    selected, setSelected, draftStatus, setDraftStatus, draftNote, setDraftNote, saving, saveError, saved, setSaved,
    editorField, dirty, draftKey, editLead, closeEditor, saveFollowUp, statusOf, setConfirmed,
  };
}
