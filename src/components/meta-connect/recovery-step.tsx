import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AttemptDTO } from "@/lib/meta/connect-contracts";
import { useNotices } from "@/i18n/notices";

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
              <p>{blocker.message}</p>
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
