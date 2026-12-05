export function readLeadSyncTime(key: string): number {
  try { return Number(localStorage.getItem(key)); } catch { return 0; }
}

export function saveLeadSyncTime(key: string, completedAt: number) {
  try { localStorage.setItem(key, String(completedAt)); } catch { return; }
}
