"use client";
import { useNotices, useNoticeGroup } from "@/i18n/notices";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export type AdFilter = "all" | "draft" | "approved";

/** Status filter and search over the ads board. */
export function AdFilters({ filter, onFilter, search, onSearch, total, reviewCount, approvedCount }: {
  filter: AdFilter; onFilter: (value: AdFilter) => void; search: string; onSearch: (value: string) => void;
  total: number; reviewCount: number; approvedCount: number;
}) {
  const tn = useNotices();
  const tx = useNoticeGroup("studioTexts");
  return (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <fieldset className="flex min-w-0 flex-wrap gap-1">
            <legend className="sr-only">{tn("labels.adStatus")}</legend>
            {(
              [
                ["all", tx("all"), total],
                ["draft", tx("needsReview"), reviewCount],
                ["approved", tx("approved"), approvedCount],
              ] as const
            ).map(([value, label, count]) => (
              <label
                key={value}
                className={cn(
                  "flex min-h-11 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-sm sm:px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                  filter === value
                    ? "bg-slate-100 font-medium text-slate-900"
                    : "text-slate-600 hover:bg-slate-50",
                )}
              >
                {/* The label is the control; the radio stays for keyboard and screen readers. */}
                <input
                  type="radio"
                  name="creative-status"
                  checked={filter === value}
                  onChange={() => onFilter(value)}
                  className="sr-only"
                />
                {label} <span className="font-normal text-slate-500">({count})</span>
              </label>
            ))}
          </fieldset>
          <label className="relative min-w-0 lg:shrink-0">
            <span className="sr-only">{tn("labels.searchAds")}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder={tn("labels.searchAds")}
              className="h-11 w-full rounded-md border border-slate-300 pl-9 pr-3 text-sm lg:w-60"
            />
          </label>
        </div>
  );
}
