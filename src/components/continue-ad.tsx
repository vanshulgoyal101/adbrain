"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { readDraft } from "@/lib/creative/assistant-draft";

const noSubscription = () => () => {};
const dismissKey = (businessId: string) => `adbrain:continue-ad-dismissed:${businessId}`;

/** The offer of an unfinished Create draft on this device, or "" (also during server rendering, so hydration matches). */
function unfinishedOffer(businessId: string): string {
  const draft = readDraft(businessId);
  const offer = draft && draft.started && draft.phase !== "done" ? draft.goal.trim() : "";
  try {
    return offer && sessionStorage.getItem(dismissKey(businessId)) === offer ? "" : offer;
  } catch {
    return offer;
  }
}

/** #3069: Home's first card when a Create draft is unfinished; one button back to Create, where the draft resumes. */
export function ContinueAd({ businessId, title, button, dismiss }: { businessId: string; title: string; button: string; dismiss: string }) {
  const stored = useSyncExternalStore(noSubscription, () => unfinishedOffer(businessId), () => "");
  const [dismissed, setDismissed] = useState(false);
  if (!stored || dismissed) return null;
  const onDismiss = () => {
    try { sessionStorage.setItem(dismissKey(businessId), stored); } catch { /* the card just returns on the next visit */ }
    setDismissed(true);
  };
  return (
    <section className="flex items-center gap-3 rounded-md border border-slate-200 bg-white p-3 sm:p-4">
      <p className="min-w-0 flex-1 text-sm text-slate-900"><span className="line-clamp-2 break-words">{title.replace("{offer}", stored)}</span></p>
      <Link href="/create" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover">{button}</Link>
      <button type="button" onClick={onDismiss} aria-label={dismiss} className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100">
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
}
