import { Input, Label } from "@/components/ui/input";
import { WeeklyCapLine } from "@/components/weekly-cap-line";
import { BUDGET_PRESETS } from "@/lib/campaign/budget";
import type { WeeklyCapNotice } from "@/lib/campaign/spend";
import { formatPerDay } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The composer's daily budget input with its quick amounts, placed error and weekly-cap refusal. */
export function BudgetField({ budget, abTest, totalDailyBudget, error, cap, onChange, onPreset }: {
  budget: number;
  abTest: boolean;
  totalDailyBudget: number;
  /** The placed error message when it belongs to the budget, else null. */
  error: string | null;
  cap: WeeklyCapNotice | null;
  onChange: (value: number) => void;
  onPreset: (amount: number) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor="budget">{abTest ? "Daily budget per ad set (₹)" : "Daily budget (₹)"}</Label>
      <Input
        id="budget"
        type="number"
        min={50}
        value={budget}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-invalid={error !== null || undefined}
        aria-describedby={error !== null ? "budget-error" : cap?.exceeds ? "budget-cap" : undefined}
      />
      {/* #1163: the quick amounts sit with the budget they set. */}
      <div className="flex flex-wrap items-center gap-2">
        {BUDGET_PRESETS.map((amount) => (
          <button
            key={amount}
            type="button"
            onClick={() => onPreset(amount)}
            className={cn(
              "min-h-11 rounded-full border px-3 text-sm font-medium transition-colors sm:min-h-8 sm:text-xs",
              budget === amount
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-slate-200 text-slate-600 hover:border-slate-300",
            )}
          >
            {formatPerDay(amount)}
          </button>
        ))}
        {abTest && <span className="basis-full text-xs font-medium text-slate-600">Total: {formatPerDay(totalDailyBudget)} across 2 ad sets</span>}
      </div>
      {error !== null && <p id="budget-error" role="alert" className="text-sm font-medium text-red-800">{error}</p>}
      {/* #1342: an over-cap budget is refused here, where it's typed, not first at Activate. */}
      {error === null && cap?.exceeds && <WeeklyCapLine id="budget-cap" notice={cap} />}
    </div>
  );
}
