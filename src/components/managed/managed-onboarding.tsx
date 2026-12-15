"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { useNotices } from "@/i18n/notices";
import type { OnboardingProgress, StepStatus } from "@/lib/managed/onboarding";

type CustomerStep = keyof OnboardingProgress["customer"];
type BackgroundStep = keyof OnboardingProgress["background"];

const CUSTOMER: CustomerStep[] = ["pay", "page", "whatsapp", "card"];
const BACKGROUND: BackgroundStep[] = ["childBusiness", "adAccount"];

function Marker({ status, index }: { status: StepStatus; index: number }) {
  if (status === "done") return <span className="flex size-8 items-center justify-center rounded-full bg-blue-600 text-white"><Check className="size-4" aria-hidden="true" /></span>;
  if (status === "failed") return <span className="flex size-8 items-center justify-center rounded-full bg-red-50 text-red-700"><AlertTriangle className="size-4" aria-hidden="true" /></span>;
  return (
    <span className={cn("flex size-8 items-center justify-center rounded-full border text-sm font-semibold",
      status === "current" ? "border-blue-600 text-blue-700" : "border-slate-300 text-slate-500")}>{index}</span>
  );
}

/**
 * #526: one screen from sign-up to 'Ready to advertise'. The owner's four steps, in order, with the
 * current one open (its content comes from `steps`), and AdBrain's background work beside them.
 */
export function ManagedOnboarding({ progress, steps }: { progress: OnboardingProgress; steps: Record<CustomerStep, ReactNode> }) {
  const tn = useNotices();
  const t = (key: string, values?: Record<string, string>) => tn(`managedOnboarding.${key}` as never, values as never);
  if (progress.ready) {
    return (
      <section aria-labelledby="onboarding-title" className="mx-auto max-w-xl py-10">
        <h1 id="onboarding-title" className="font-display text-2xl font-semibold text-slate-950">{t("readyTitle")}</h1>
        <p className="mt-2 text-slate-600">{t("readyBody")}</p>
        <Link href="/create" className="mt-6 inline-flex min-h-11 items-center rounded-md bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700">{t("createAds")}</Link>
      </section>
    );
  }
  const failed = progress.failed;
  return (
    <section aria-labelledby="onboarding-title" className="mx-auto grid max-w-5xl gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0">
        <h1 id="onboarding-title" className="font-display text-2xl font-semibold text-slate-950">{t("getReadyTitle")}</h1>
        <p className="mt-2 max-w-prose text-slate-600">{t("getReadyBody")}</p>
        {failed && (
          <Alert variant="error" className="mt-6">
            <p>{t(`failed.${failed.step}`)}</p>
            {failed.code && <p className="mt-1 text-sm">{t("supportRef")} <code>{failed.code}</code></p>}
          </Alert>
        )}
        <ol className="mt-8 space-y-4" aria-label={t("yourSteps")}>
          {CUSTOMER.map((key, index) => {
            const status = progress.customer[key];
            const open = status === "current" || status === "failed";
            return (
              <li key={key} aria-current={status === "current" ? "step" : undefined}
                className={cn("rounded-xl border p-4", open ? "border-blue-200 bg-white shadow-sm" : "border-slate-200")}>
                <div className="flex items-start gap-3">
                  <Marker status={status} index={index + 1} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <h2 className="font-display font-semibold text-slate-950">{t(`customer.${key}.title`)}</h2>
                      <span className="text-sm text-slate-600">{t(`status.${status}`)}</span>
                    </div>
                    {open && <p className="mt-1 text-sm text-slate-600">{t(`customer.${key}.detail`)}</p>}
                  </div>
                </div>
                {open && <div className="mt-4 sm:pl-11">{steps[key]}</div>}
              </li>
            );
          })}
        </ol>
      </div>
      <aside aria-labelledby="background-title" className="border-t border-slate-200 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <h2 id="background-title" className="font-display font-semibold text-slate-950">{t("backgroundTitle")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("backgroundBody")}</p>
        <ul className="mt-4 space-y-3">
          {BACKGROUND.map((key) => {
            const status = progress.background[key];
            return (
              <li key={key} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center" aria-hidden="true">
                  {status === "done" ? <Check className="size-4 text-blue-700" />
                    : status === "working" ? <Loader2 className="size-4 animate-spin text-slate-600" />
                      : status === "failed" ? <AlertTriangle className="size-4 text-red-700" />
                        : <span className="size-2 rounded-full bg-slate-300" />}
                </span>
                <span>
                  <span className="block font-medium text-slate-900">{t(`background.${key}.title`)}</span>
                  <span className="block text-slate-600">{status === "waiting" ? t(`background.${key}.waiting`) : t(`status.${status}`)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </aside>
    </section>
  );
}
