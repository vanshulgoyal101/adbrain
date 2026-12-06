import { startTransition, useEffect, useRef } from "react";
import { failureText } from "@/lib/failure-text";
import { keptLeadForm, readLeadFormMemory } from "@/lib/campaign/campaigns-memory";
import { createMetaConnectClient } from "@/lib/meta-connect-ui/client";

const LEAD_FORMS_FRESH_MS = 60_000;

export async function fetchDraftForms<F>(fallback: string, signal?: AbortSignal, fresh = false): Promise<F[]> {
  const response = await fetch(`/api/campaigns/lead-forms${fresh ? "?fresh=1" : ""}`, { cache: "no-store", signal });
  const data = await response.json() as { forms?: F[]; error?: string };
  if (!response.ok || data.error || !Array.isArray(data.forms)) throw new Error(data.error ?? fallback);
  return data.forms;
}

type Ids = { businessId: string; ownerId: string };

/** Lead forms, WhatsApp status and saved drafts the composer reads from the server, with their loading and abort handling. */
export function useComposerLookups<F extends { id: string }>(p: {
  ids: Ids; showComposer: boolean; connectedForDraft: boolean; destination: string; leadFormMemoryKey: string;
  formsLoadFailed: string; formsUnavailable: string; draftsLoadFailed: string; formsRetry: number;
  setAvailableForms: (forms: F[]) => void;
  setLeadFormId: (update: (current: string) => string) => void;
  setFormsLoading: (value: boolean) => void;
  setFormsError: (value: string | null) => void;
  setSavedDrafts: (drafts: Awaited<ReturnType<ReturnType<typeof createMetaConnectClient>["drafts"]>>) => void;
  setError: (message: string) => void;
}) {
  const { ids, showComposer, connectedForDraft, destination, leadFormMemoryKey, formsLoadFailed, formsUnavailable, draftsLoadFailed, formsRetry,
    setAvailableForms, setLeadFormId, setFormsLoading, setFormsError, setSavedDrafts, setError } = p;
  const formsFreshnessRef = useRef<{ ownerId: string; businessId: string; retry: number; fetchedAt: number } | null>(null);
  const business = { id: ids.businessId, owner_id: ids.ownerId };
  useEffect(() => {
    if (!showComposer || !connectedForDraft || destination !== "instant_form") return;
    const freshness = formsFreshnessRef.current;
    if (freshness?.ownerId === business.owner_id && freshness.businessId === business.id &&
      freshness.retry === formsRetry && Date.now() - freshness.fetchedAt < LEAD_FORMS_FRESH_MS) return;
    formsFreshnessRef.current = null;
    const controller = new AbortController();
    startTransition(() => { setFormsLoading(true); setFormsError(null); });
    // #271: after a retry or reconnect, skip the server's ten-minute form cache.
    void fetchDraftForms<F>(formsLoadFailed, controller.signal, formsRetry > 0).then(forms => {
      if (controller.signal.aborted) return;
      formsFreshnessRef.current = { ownerId: business.owner_id, businessId: business.id, retry: formsRetry, fetchedAt: Date.now() };
      setAvailableForms(forms);
      setLeadFormId(current => keptLeadForm(current, forms, readLeadFormMemory(leadFormMemoryKey)));
    }).catch(() => { if (!controller.signal.aborted) setFormsError(formsUnavailable); }).finally(() => {
      if (!controller.signal.aborted) setFormsLoading(false);
    });
    return () => controller.abort();
  }, [showComposer, connectedForDraft, business.id, business.owner_id, formsRetry, destination, leadFormMemoryKey, formsLoadFailed, formsUnavailable, setAvailableForms, setFormsError, setFormsLoading, setLeadFormId]);

  useEffect(() => {
    const controller = new AbortController();
    void createMetaConnectClient().drafts(business.id, controller.signal).then((drafts) => {
      if (!controller.signal.aborted) setSavedDrafts(drafts);
    }).catch((reason) => {
      if (!controller.signal.aborted) setError(failureText(reason, draftsLoadFailed));
    });
    return () => controller.abort();
  }, [business.id, draftsLoadFailed, setError, setSavedDrafts]);

}
