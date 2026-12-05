"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { enquiriesTranslator } from "@/i18n/words";
import { workflowStatuses, type WorkflowStatus } from "@/lib/leads/filters";
import styles from "../lead-inbox.module.css";

type Result = { changed: number; status: WorkflowStatus; failed: string[]; error?: boolean } | null;

/** #3332: the select-mode bar: how many are picked, the status to give them, and what happened to each. */
export function LeadBulkBar({ t, count, status, setStatus, applying, result, onApply, onClear, onDone }: {
  t: ReturnType<typeof enquiriesTranslator>; count: number; status: WorkflowStatus; setStatus: (status: WorkflowStatus) => void;
  applying: boolean; result: Result; onApply: () => void; onClear: () => void; onDone: () => void;
}) {
  return (
    <div className={styles.bulkBar} role="group" aria-label={t("bulk.label")}>
      <span role="status">{t("bulk.count", { count })}</span>
      <label>{t("bulk.markAs")}
        <select value={status} disabled={applying} onChange={event => setStatus(event.target.value as WorkflowStatus)}>
          {workflowStatuses.map(value => <option key={value} value={value}>{t(`status.${value}`)}</option>)}
        </select>
      </label>
      <Button size="sm" disabled={count === 0 || applying} onClick={onApply}>{applying && <Loader2 size={16} className="animate-spin" />}{t("bulk.apply")}</Button>
      <Button size="sm" variant="outline" disabled={count === 0 || applying} onClick={onClear}>{t("bulk.clear")}</Button>
      <Button size="sm" variant="outline" onClick={onDone}>{t("bulk.done")}</Button>
      <div role="status" className={styles.bulkResult}>
        {result?.error ? t("bulk.error")
          : result && <>
            {result.changed > 0 && <p>{t("bulk.changed", { count: result.changed, status: t(`status.${result.status}`) })}</p>}
            {result.failed.length > 0 && <p>{t("bulk.failed", { names: result.failed.join(", ") })}</p>}
          </>}
      </div>
    </div>
  );
}
