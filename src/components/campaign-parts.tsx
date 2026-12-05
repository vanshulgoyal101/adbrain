"use client";

import { useNotices } from "@/i18n/notices";

/** Small presentational pieces of the campaigns page, moved out of `campaigns.tsx` to keep it under its C4 ceiling (#2150). */
export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-lg font-bold text-slate-900">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

const HOW_IT_WORKS_STEPS = ["labels.howStep1", "labels.howStep2", "labels.howStep3", "labels.howStep4"] as const;

export function HowItWorks() {
  const tn = useNotices();
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {tn("labels.whatHappensNext")}
      </p>
      <ol className="mt-2 flex flex-col gap-1.5">
        {HOW_IT_WORKS_STEPS.map((step, i) => (
          <li key={i} className="flex gap-2 text-sm text-slate-600">
            <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
              {i + 1}
            </span>
            <span>{tn(step)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
