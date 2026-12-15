"use client";

import { useState, useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { saveAlertSettings, startAlertVerification } from "@/app/(app)/settings/whatsapp-alerts-actions";
import type { AlertSettings } from "@/lib/alerts/alert-settings";
import type { AppLocale } from "@/i18n/locale";
import { useWords } from "@/i18n/client-words";

/**
 * #701: Settings → WhatsApp alerts. Each new enquiry within a minute and one daily results line,
 * on the owner's own WhatsApp, only after they confirm the number by sending START. STOP ends both.
 */
export function WhatsAppAlerts({ businessId, initial, locale = "en", preview }: { businessId: string; initial: AlertSettings; locale?: AppLocale; preview?: Record<"en" | "hi", string> }) {
  const t = useWords(locale, "settings");
  const [settings, setSettings] = useState(initial);
  // #1720 (CPO): before the first save, both on and in the app's language; nothing sends until the number sends START.
  const [draft, setDraft] = useState(initial.saved === false
    ? { leadAlerts: true, dailyResults: true, language: locale === "hi" ? "hi" as const : "en" as const }
    : { leadAlerts: initial.leadAlerts, dailyResults: initial.dailyResults, language: initial.language });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Save uses aria-disabled, not disabled: after a save it has nothing left to do, and a disabled button drops keyboard focus.
  const changed = draft.leadAlerts !== settings.leadAlerts || draft.dailyResults !== settings.dailyResults || draft.language !== settings.language;

  const save = () => startTransition(async () => {
    const result = await saveAlertSettings({ businessId, ...draft }).catch(() => ({ ok: false as const, error: t("alertsSaveFailed") }));
    if (!result.ok) { setMessage({ ok: false, text: result.error }); return; }
    setSettings(result.settings);
    setMessage({ ok: true, text: draft.leadAlerts || draft.dailyResults
      ? t(result.settings.number ? "alertsSaved" : "alertsSavedConfirm")
      : t("alertsSavedOff") });
  });
  const confirm = () => startTransition(async () => {
    const result = await startAlertVerification({ businessId }).catch(() => ({ ok: false as const, error: t("alertsConfirmFailed") }));
    if (!result.ok) { setMessage({ ok: false, text: result.error }); return; }
    setMessage(null);
    setLink(result.link);
  });

  const confirmed = Boolean(settings.number && !settings.optedOut);
  // #847: the number is the gate, so until it's confirmed that step comes first; afterwards it's a footnote.
  const numberStep = <div className={confirmed ? "mt-5 border-t border-slate-100 pt-4 text-sm text-slate-700" : "mt-4 border-b border-slate-100 pb-4 text-sm text-slate-700"}>
    {confirmed
      ? <p>{t.rich("alertsGoTo", { number: () => <span className="whitespace-nowrap font-medium">{settings.number}</span> })}</p>
      : <p>{t(settings.optedOut ? "alertsOptedOut" : "alertsFirstStep")}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {link
        ? <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover">{t("alertsOpenWhatsApp")}</a>
        : <Button type="button" variant="outline" disabled={pending} onClick={confirm}>{t(settings.number ? "alertsOtherNumber" : "alertsConfirmNumber")}</Button>}
      {link && <span className="text-xs text-slate-500">{t("alertsLinkNote")}</span>}
    </div>
  </div>;

  return <section aria-labelledby="whatsapp-alerts-title" className="rounded-lg border border-slate-200 bg-white p-6">
    <h2 id="whatsapp-alerts-title" className="font-display flex items-center gap-2 font-semibold text-slate-900"><MessageCircle className="h-4 w-4" aria-hidden="true" />{t("alertsTitle")}</h2>
    <p className="mt-1 text-sm text-slate-600">{t("alertsIntro")}</p>
    {!confirmed && numberStep}
    <div className="mt-4 grid gap-3">
      {/* #1720: the daily line is what a WhatsApp-ads pilot gets; form enquiries come only from form ads. */}
      <label className="flex items-start gap-3 text-sm text-slate-800">
        <input type="checkbox" checked={draft.dailyResults} onChange={(event) => { setDraft({ ...draft, dailyResults: event.target.checked }); setMessage(null); }} className="mt-0.5 h-4 w-4 accent-blue-600" />
        <span><span className="font-medium">{t("alertsDaily")}</span><span className="block text-xs text-slate-500">{t("alertsDailyDetail")}</span></span>
      </label>
      {preview && draft.dailyResults && <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700" data-testid="daily-preview">
        <span className="block text-xs text-slate-500">{t("alertsPreviewLabel")}</span>{preview[draft.language]}
      </p>}
      <label className="flex items-start gap-3 text-sm text-slate-800">
        <input type="checkbox" checked={draft.leadAlerts} onChange={(event) => { setDraft({ ...draft, leadAlerts: event.target.checked }); setMessage(null); }} className="mt-0.5 h-4 w-4 accent-blue-600" />
        <span><span className="font-medium">{t("alertsForm")}</span><span className="block text-xs text-slate-500">{t("alertsFormDetail")}</span></span>
      </label>
      <label className="grid max-w-xs gap-1 text-sm font-medium text-slate-800">{t("alertsLanguage")}
        <select value={draft.language} onChange={(event) => { setDraft({ ...draft, language: event.target.value as "en" | "hi" }); setMessage(null); }} className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal">
          <option value="en">{t("alertsLanguageEn")}</option>
          <option value="hi">हिंदी (Hindi)</option>
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" aria-disabled={pending || !changed || undefined} onClick={() => { if (!pending && changed) save(); }}>{t("alertsSave")}</Button>
        <p role="status" className="text-sm text-slate-600">{message?.ok ? message.text : ""}</p>
      </div>
    </div>
    {confirmed && numberStep}
    {message && !message.ok && <div className="mt-4"><Alert variant="error">{message.text}</Alert></div>}
  </section>;
}
