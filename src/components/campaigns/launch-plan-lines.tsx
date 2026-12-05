import { formatMoney } from "@/lib/format";
import { launchPlan } from "@/lib/campaign/launch-plan";
import type { AppLocale } from "@/i18n/locale";
import type { campaignsTranslator } from "@/i18n/words";
import type { DeliverySnapshot } from "@/components/campaigns/use-activation-review";

const WHERE = { whatsapp: "whereWhatsapp", website: "whereWebsite", form: "whereForm", other: "whereOther" } as const;

/** #3303: the plan in four plain lines above the Launch confirm: spend with GST, where people land, who sees it, how long it runs. */
export function LaunchPlanLines({ tc, locale, delivery, dailyBudget, days }: {
  tc: ReturnType<typeof campaignsTranslator>;
  locale: AppLocale;
  delivery: DeliverySnapshot;
  dailyBudget: number;
  /** The chosen run length for a capped run; null when the campaign keeps its own Meta schedule. */
  days: number | null;
}) {
  const adSet = delivery.adSets[0];
  const plan = launchPlan({ dailyBudget, days, destinationType: adSet?.destinationType ?? null, targeting: adSet?.targeting });
  const places = new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(plan.places);
  const who = plan.places.length
    ? plan.age ? tc("activation.plan.whoAge", { places, min: plan.age.min, max: plan.age.max }) : tc("activation.plan.whoNoAge", { places })
    : plan.age ? tc("activation.plan.whoNoPlaces", { min: plan.age.min, max: plan.age.max }) : tc("activation.plan.whoUnknown");
  const lines = [
    plan.totalWithGst === null
      ? tc("activation.plan.spendOpen", { daily: formatMoney(plan.perDay) })
      : tc("activation.plan.spendRun", { daily: formatMoney(plan.perDay), total: formatMoney(plan.totalWithGst), count: plan.days ?? 0 }),
    tc(`activation.plan.${WHERE[plan.destination]}`),
    who,
    plan.days === null ? tc("activation.plan.runsOpen") : tc("activation.plan.runsFor", { count: plan.days }),
  ];
  return (
    <section aria-label={tc("activation.plan.title")} className="mt-3 rounded-md border border-slate-200 bg-white p-3 text-slate-900">
      <h4 className="text-xs font-medium text-slate-500">{tc("activation.plan.title")}</h4>
      <ol className="mt-1 list-decimal space-y-1 pl-5">{lines.map((line) => <li key={line}>{line}</li>)}</ol>
    </section>
  );
}
