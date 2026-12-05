import Link from "next/link";
import { Check } from "lucide-react";
import type { FirstStep } from "@/lib/home-first-steps";
import { translator, type AppLocale } from "@/i18n/locale";

/** #3307: four steps to the first enquiry. Done steps collapse into one line; the next step is the one button. */
export function HomeFirstSteps({ steps, locale = "en" }: { steps: FirstStep[]; locale?: AppLocale }) {
  const t = translator(locale, "home");
  const done = steps.filter((step) => step.state === "done");
  const rest = steps.filter((step) => step.state !== "done");
  return (
    <section aria-labelledby="first-steps-title" className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <h2 id="first-steps-title" className="font-semibold text-slate-900">{t("firstSteps.title")}</h2>
      {done.length > 0 && (
        <details className="mt-2 text-sm text-slate-600">
          <summary className="inline-flex min-h-11 cursor-pointer items-center">{t("firstSteps.done", { n: done.length, total: steps.length })}</summary>
          <ul className="grid gap-1 pb-2">
            {done.map((step) => <li key={step.id} className="flex items-center gap-2"><Check className="h-4 w-4 text-green-700" aria-hidden="true" />{t(`firstSteps.${step.id}.title`)}</li>)}
          </ul>
        </details>
      )}
      <ol className="mt-2 grid gap-3">
        {rest.map((step) => step.state === "next"
          ? <li key={step.id} aria-current="step" className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-slate-900"><span className="font-medium">{t(`firstSteps.${step.id}.title`)}</span> <span className="text-slate-600">{t(`firstSteps.${step.id}.hint`)}</span></span>
            <Link href={step.href} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">{t(`firstSteps.${step.id}.action`)}</Link>
          </li>
          : <li key={step.id} className="text-sm text-slate-500">{t(`firstSteps.${step.id}.title`)}</li>)}
      </ol>
    </section>
  );
}
