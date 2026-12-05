import { Stat } from "@/components/campaign-parts";
import { formatMoney, formatNumber } from "@/lib/format";
import { bookedLabel, costPerCustomer } from "@/lib/campaign/real-enquiries";
import { costPerRealEnquiry } from "@/lib/campaign/real-enquiry-cost";
import type { campaignsTranslator } from "@/i18n/words";
import type { CampaignResult } from "@/lib/types";

/**
 * What the owner's marks say about a campaign: bookings and customers (#798, #1994) and, from #2965 (#2905), ₹ of ad
 * spend per enquiry marked real. No marked enquiry is "not enough marked yet", never ₹0.
 */
export function CampaignMarkedFigures({ result: r, vertical, tc }: { result: CampaignResult; vertical: string | null | undefined; tc: ReturnType<typeof campaignsTranslator> }) {
  const booked = r.booked ?? 0;
  const customers = r.customers ?? 0;
  const real = costPerRealEnquiry(r.spend, Math.max(r.marked_real ?? 0, booked));
  if (!booked && !customers && !real.enough) return null;
  return (
    // #798: what a real customer cost, beside the per-enquiry figures. #1994: bookings, the step before, come first.
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={tc("card.customersLabel")}>
      {booked > 0 && <Stat label={bookedLabel(vertical, booked).replace(/^./, (letter) => letter.toUpperCase())} value={formatNumber(booked)} />}
      <Stat label={tc("card.perRealEnquiry")} value={real.enough ? formatMoney(real.cost) : tc("card.notEnoughMarked")} />
      {customers > 0 && <>
        <Stat label={tc("card.customers", { n: customers })} value={formatNumber(customers)} />
        <Stat label={tc("card.perCustomer")} value={(() => { const cost = costPerCustomer(r.spend, customers); return cost === null ? "—" : formatMoney(cost); })()} />
      </>}
      <p className="col-span-2 -mt-2 text-xs text-slate-500 sm:col-span-4">{tc("card.fromMarked")}</p>
    </div>
  );
}
