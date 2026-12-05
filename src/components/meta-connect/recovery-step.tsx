import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AttemptDTO } from "@/lib/meta/connect-contracts";
import { useNotices } from "@/i18n/notices";

const REASON_KEYS: Record<string, string> = {
  CONNECT_NO_AD_ACCOUNT: "blockerNoAdAccount", CONNECT_NO_PAGE: "blockerNoPage", CONNECT_PAGE_ACCESS: "blockerPageAccess",
};
const CODE_KEYS: Record<string, string> = {
  REAUTH_REQUIRED: "blockerReauth", MISSING_PERMISSION: "blockerPermission", DISCOVERY_INCOMPLETE: "blockerIncomplete",
  RATE_LIMITED: "blockerBusy", UNAVAILABLE: "blockerUnavailable",
};

/** The owner's sentence for a blocker; Meta's or the server's own text is never shown. */
export function blockerKey(blocker: { code: string; connectReason?: string }): string | null {
  return (blocker.connectReason && REASON_KEYS[blocker.connectReason]) || CODE_KEYS[blocker.code] || null;
}

export function RecoveryStep({ attempt, needsReconnect, onRetry, onReconnect }: {
  attempt: AttemptDTO | null;
  needsReconnect: boolean;
  onRetry: () => void;
  onReconnect: () => void;
}) {
  const tn = useNotices();
  const t = (key: string) => tn(`metaConnectSteps.${key}` as never);
  return (
    <div className="space-y-4">
      {Boolean(attempt?.blockers.length) && (
        <ul aria-label={t("issuesLabel")} className="space-y-3 text-sm text-slate-700">
          {attempt?.blockers.map((blocker, index) => (
            <li key={`${blocker.code}:${index}`} className="space-y-2">
              <p>{blockerKey(blocker) ? t(blockerKey(blocker) as string) : blocker.message}</p>
              {blocker.action?.kind === "open_meta" && (
                <a className="inline-flex items-center gap-2 text-blue-700 underline underline-offset-4" href={blocker.action.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />{blocker.action.label}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {!needsReconnect && <Button onClick={() => onRetry()}>{t("checkAgain")}</Button>}
        <Button variant={needsReconnect ? "primary" : "outline"} onClick={() => onReconnect()}>{t("reconnect")}</Button>
      </div>
    </div>
  );
}
