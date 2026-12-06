"use client";

import { failureText } from "@/lib/failure-text";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { settingsTranslator, type Words } from "@/i18n/words";

/** #3349: Settings → "Download my data": the owner's own JSON file, fetched from the tenant-scoped read-only route. */
export function DownloadMyData({ words }: { words?: Words<"settings"> }) {
  const t = settingsTranslator(words);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/my-data", { cache: "no-store" });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(body?.error ?? t("privacy.downloadFailed"));
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url; link.download = "adbrain-my-data.json";
      document.body.append(link); link.click(); link.remove();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(failureText(cause, t("privacy.downloadFailed")));
    } finally { setBusy(false); }
  }

  return <div className="space-y-2">
    <p className="text-sm text-slate-600">{t("privacy.downloadHint")}</p>
    {error && <Alert variant="error">{error}</Alert>}
    <Button type="button" variant="outline" disabled={busy} onClick={download}>{busy ? t("privacy.downloading") : t("privacy.downloadData")}</Button>
  </div>;
}
