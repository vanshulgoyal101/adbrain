import { WalletCards } from "lucide-react";
import { PauseAllAds } from "@/components/pause-all-ads";
import { translator, type AppLocale } from "@/i18n/locale";
import type { MetaConnection } from "@/services/meta-access";
import { TestCheckout } from "@/components/test-checkout";
import { ProductionCheckout } from "@/components/production-checkout";
import { CustomerBalance } from "@/components/customer-balance";
import { BillingTabs, type BillingTab } from "@/components/billing-tabs";
import type { CustomerBalanceView as Balance } from "@/lib/payments-shared/customer-balance-contracts";

const OPERATOR_NAME = "Vanshul Goyal";

type BillingConnection = Pick<MetaConnection, "adAccountId" | "ready" | "pending" | "expired">;

/** #1358: a business with any money shows its Ad budget first; one that hasn't paid yet starts on Payments. */
export function initialBillingTab(balance: Balance | null, requested?: string | null): BillingTab {
  if (requested === "payments" || requested === "budget") return requested;
  const anyMoney = balance && [balance.remainingPaise, balance.reservedPaise, balance.mediaCostPaise, balance.taxCostPaise, balance.refundedPaise].some((paise) => paise > 0);
  return anyMoney ? "budget" : "payments";
}

export function ManagedBilling({ connection, testBusinessId, liveBusinessId, initialBalance = null, billingTab, locale = "en" }: {
  locale?: AppLocale;
  connection: BillingConnection | null; testBusinessId?: string; liveBusinessId?: string; initialBalance?: Balance | null;
  /** `/settings?billing=payments|budget` opens that tab. */
  billingTab?: string | null;
}) {
  if (liveBusinessId) return <BillingTabs key={liveBusinessId} initialTab={initialBillingTab(initialBalance, billingTab)}
    budget={<CustomerBalance key={`allowance-${liveBusinessId}`} businessId={liveBusinessId} initialBalance={initialBalance} />}
    payments={<ProductionCheckout key={liveBusinessId} businessId={liveBusinessId} />} />;
  const ts = translator(locale, "settings");
  const connectionStatus = !connection ? ts("managed.temporarilyUnavailable")
    : connection.expired ? ts("managed.reconnect")
      : connection.ready ? ts("managed.connected")
        : connection.pending ? ts("managed.selectAccount") : ts("managed.notConnected");

  return (
    <section aria-labelledby="managed-billing-title" className="space-y-5 border-t border-slate-200 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="managed-billing-title" className="flex items-center gap-2 font-semibold text-slate-900">
          <WalletCards aria-hidden="true" className="h-5 w-5 text-blue-600" />
          {ts("managed.title")}
        </h2>
        <span className="text-sm font-medium text-amber-700">{ts("managed.notEnabled")}</span>
      </div>

      <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        <div><dt className="text-slate-500">{ts("managed.operator")}</dt><dd className="mt-1 font-medium text-slate-900">{OPERATOR_NAME}</dd></div>
        <div><dt className="text-slate-500">{ts("managed.market")}</dt><dd className="mt-1 font-medium text-slate-900">{ts("managed.marketValue")}</dd></div>
        <div><dt className="text-slate-500">{ts("managed.metaConnection")}</dt><dd className="mt-1 font-medium text-slate-900">{connectionStatus}</dd></div>
        <div><dt className="text-slate-500">{ts("managed.adAccount")}</dt><dd className="mt-1 break-all font-mono text-slate-900">{connection ? connection.adAccountId ?? ts("adAccountNotSelected") : ts("managed.unavailable")}</dd></div>
        <div><dt className="text-slate-500">{ts("managed.responsibility")}</dt><dd className="mt-1 font-medium text-slate-900">{ts("managed.operatorManaged")}</dd></div>
      </dl>

      <div className="border-y border-slate-200 py-4">
        <p className="text-sm leading-6 text-slate-700">{ts("managed.payAny")}</p>
        <p className="mt-3 text-xs leading-5 text-slate-500">{ts("managed.scope")}</p>
      </div>

      <p className="text-sm leading-6 text-slate-600">{ts("managed.operatorPays")}</p>
      <p className="text-sm leading-6 text-slate-600">{ts("managed.refund")}</p>
      <p className="text-xs leading-5 text-slate-500">{ts("managed.notLive")}</p>
      {testBusinessId && <TestCheckout key={testBusinessId} businessId={testBusinessId} />}
    </section>
  );
}
/**
 * #759 (CTO): payment appears only where AdBrain holds ad money (managed). An own-account owner pays Meta
 * directly and an operator-funded business is paid by the operator, so neither is asked to pay; nor is anyone
 * while the funding mode can't be read.
 */
export function BillingSection({ mode, locale = "en", runningCampaigns = [], ...billing }: {
  mode: "managed" | "own" | "operator" | null;
  locale?: AppLocale;
  /** #1968 (frame 7): an own-account owner can stop everything next to "If you stop"; hidden while nothing runs. */
  runningCampaigns?: Parameters<typeof PauseAllAds>[0]["campaigns"];
} & Parameters<typeof ManagedBilling>[0]) {
  if (mode === "managed") return <ManagedBilling locale={locale} {...billing} />;
  if (mode !== "own") return null;
  const t = translator(locale, "settings");
  return (
    <section aria-labelledby="own-billing-title" className="space-y-2 border-t border-slate-200 pt-6">
      <h2 id="own-billing-title" className="flex items-center gap-2 font-semibold text-slate-900">
        <WalletCards aria-hidden="true" className="h-5 w-5 text-blue-600" />
        {t("billingTitle")}
      </h2>
      <p className="text-sm leading-6 text-slate-600">{t("ownBilling")}</p>
      <IfYouStop locale={locale} />
      <PauseAllAds locale={locale} campaigns={runningCampaigns} />
    </section>
  );
}

/** #1916 (CPO, #1880): what happens if an own-account owner stops paying, disconnects or deletes. Copy only. */
function IfYouStop({ locale }: { locale: AppLocale }) {
  const t = translator(locale, "settings");
  const rows = [["payingLead", "paying"], ["disconnectLead", "disconnect"], ["deleteLead", "delete"]] as const;
  return (
    <ul aria-label={t("ifYouStop.title")} className="space-y-1.5 text-sm leading-6 text-slate-600">
      {rows.map(([lead, text]) => (
        <li key={lead}><strong className="font-medium text-slate-900">{t(`ifYouStop.${lead}`)}</strong> {t(`ifYouStop.${text}`)}</li>
      ))}
    </ul>
  );
}
