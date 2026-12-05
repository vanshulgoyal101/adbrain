/** Small pure helpers shared by the core scoreboard and its north-star rows. */

export const percent = (part: number, whole: number) => (whole ? (100 * part) / whole : 0);
export const fmtPct = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function p90(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(0.9 * sorted.length) - 1];
}

export const IST_MS = 5.5 * 3_600_000;
export const istDay = (iso: string) => new Date(Date.parse(iso) + IST_MS).toISOString().slice(0, 10);

export const RESULTS_PAGES = ["/dashboard", "/campaigns", "/leads"] as const;
