import { Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNotices } from "@/i18n/notices";

/** #3264: after a successful activation, what happens next, in four short lines and one button back to the list. */
export function LaunchNextSteps({ onDone }: { onDone: () => void }) {
  const tn = useNotices();
  return (
    <section aria-labelledby="launch-next-title" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-slate-800">
      <h2 id="launch-next-title" className="font-display flex items-center gap-2 text-base font-semibold text-slate-950"><Rocket className="h-4 w-4" aria-hidden="true" />{tn("launchNext.title")}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>{tn("launchNext.review")}</li>
        <li>{tn("launchNext.first")}</li>
        <li>{tn("launchNext.alerts")}</li>
      </ul>
      <Button type="button" className="mt-3 min-h-11" onClick={onDone}>{tn("launchNext.cta")}</Button>
    </section>
  );
}
