"use client";

import type { CandidateDTO } from "@/lib/meta/connect-contracts";
import { formatAccount } from "@/components/meta-connect/account-format";

export function CandidateChoice({
  candidate,
  selected,
  onChange,
}: {
  candidate: CandidateDTO;
  selected: boolean;
  onChange: () => void;
}) {
  const { assets } = candidate;
  return (
    <label className="flex cursor-pointer gap-3 rounded-md border border-slate-200 p-3 has-checked:border-blue-500 has-checked:bg-blue-50">
      <input
        type="radio"
        name="meta-candidate"
        checked={selected}
        disabled={!candidate.eligible}
        onChange={onChange}
        className="mt-1 h-4 w-4 accent-blue-600"
      />
      <span className="min-w-0 text-sm">
        <span className="block truncate font-medium text-slate-900">{assets.pageName}</span>
        <span className="block truncate text-slate-600">
          {assets.accountName} · {formatAccount(assets.adAccountId)} · {assets.currency}
        </span>
        {!candidate.eligible && candidate.blockers.length > 0 && (
          <span className="mt-1 block text-xs text-amber-800">{candidate.blockers[0].message}</span>
        )}
      </span>
    </label>
  );
}
