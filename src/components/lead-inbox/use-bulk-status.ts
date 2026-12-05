import { useState } from "react";
import type { Lead } from "@/lib/types";
import type { WorkflowStatus } from "@/lib/leads/filters";

/** #3332: select mode, the picked enquiries, and one request that gives them all the same status. */
export function useBulkStatus({ refresh, nameOf }: { refresh: () => void; nameOf: (lead: Lead) => string }) {
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<WorkflowStatus>("contacted");
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<{ changed: number; status: WorkflowStatus; failed: string[]; error?: boolean } | null>(null);

  function stop() { setSelecting(false); setPicked(new Set()); setResult(null); }
  function toggle(id: string) {
    setResult(null);
    setPicked(current => { const next = new Set(current); if (!next.delete(id)) next.add(id); return next; });
  }
  async function apply(leads: Lead[]) {
    if (applying || picked.size === 0) return;
    setApplying(true);
    setResult(null);
    const ids = [...picked];
    try {
      const response = await fetch("/api/leads", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, workflow_status: status }) });
      const data = await response.json() as { updated?: { id: string }[]; failed?: { id: string }[] };
      if (!response.ok || !data.updated || !data.failed) throw new Error("bulk-failed");
      const failedIds = new Set(data.failed.map(row => row.id));
      setPicked(new Set(ids.filter(id => failedIds.has(id))));
      setResult({ changed: data.updated.length, status, failed: ids.filter(id => failedIds.has(id)).map(id => { const lead = leads.find(row => row.id === id); return lead ? nameOf(lead) : id; }) });
      refresh();
    } catch {
      setResult({ changed: 0, status, failed: [], error: true });
    } finally {
      setApplying(false);
    }
  }
  return { selecting, start: () => setSelecting(true), stop, picked, toggle, status, setStatus, applying, apply, result, clear: () => { setPicked(new Set()); setResult(null); } };
}
