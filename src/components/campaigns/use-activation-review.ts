import { useEffect, useRef, useState } from "react";
import { createMetaConnectClient } from "@/lib/meta-connect-ui/client";
import { buildActivationPatch } from "@/lib/meta-connect-ui/campaign-flow";
import { accountFundingSchema, activationConfirmationPayload, campaignDeliverySnapshotSchema } from "@/lib/campaign/activation";
import { activationWarnings } from "@/lib/campaign/plan-check";
import { freeRoomPaise, type AccountFunding } from "@/lib/campaign/funding-check";
import { formatMoney } from "@/lib/format";
import type { campaignsTranslator } from "@/i18n/words";
import type { useNotices } from "@/i18n/notices";
import type { z } from "zod";
import type { ConnectIntent, ConnectionDTO } from "@/lib/meta/connect-contracts";
import type { Business, Campaign } from "@/lib/types";

/** The clock, read in an event handler (#1333); kept outside the hook for the compiler purity rule. */
/** What Meta reports for a campaign: its ad sets and ads and their statuses. */
export type DeliverySnapshot = z.infer<typeof campaignDeliverySnapshotSchema>;

const currentTime = () => Date.now();

/** A message already worded for the owner; any other thrown error (network, parse) is replaced by the generic sentence. */
class OwnerMessage extends Error {}

const REVIEW_TIMEOUT_MS = 15_000;

type CardError = { id: string; message: string; adsManager?: boolean; retry?: () => void };

/** The activation review (#208): its delivery, funding and cap state, and the calls that open it and change a campaign's status. */
export function useActivationReview({ business, tc, tn, setError, setCardError, clearErrors, setCampaigns, setNotice, setConnectOpen, setConnectionIntent }: {
  business: Business;
  tc: ReturnType<typeof campaignsTranslator>;
  tn: ReturnType<typeof useNotices>;
  setError: (message: string | null) => void;
  setCardError: (error: CardError | null) => void;
  clearErrors: () => void;
  setCampaigns: (update: (campaigns: Campaign[]) => Campaign[]) => void;
  setNotice: (message: string | null) => void;
  setConnectOpen: (open: boolean) => void;
  setConnectionIntent: (intent: ConnectIntent) => void;
}) {
  const activationReviewRef = useRef<HTMLDivElement>(null);
  const [activationReview, setActivationReview] = useState<Campaign | null>(null);
  // #662: the review opens above the campaign list; each Resume brings it on screen (a phone shows only the tapped card).
  const [reviewOpens, setReviewOpens] = useState(0);
  useEffect(() => {
    if (reviewOpens) activationReviewRef.current?.scrollIntoView?.({ block: "start" });
  }, [reviewOpens]);
  const [reviewConnection, setReviewConnection] = useState<ConnectionDTO | null>(null);
  const [activationDigest, setActivationDigest] = useState<string | null>(null);
  const [activationDelivery, setActivationDelivery] = useState<DeliverySnapshot | null>(null);
  const [activationFunding, setActivationFunding] = useState<AccountFunding | null>(null);
  // #759: only an operator-funded business must set an account spending limit; an owner's own account needn't.
  const [spendLimitRequired, setSpendLimitRequired] = useState(true);
  const [capDays, setCapDays] = useState(3);
  const [activationLearning, setActivationLearning] = useState<{ costPerResultRupees: number | null; pausedAt: string | null; now: number } | null>(null);
  // #1055: ads the owner paused from the campaign card; they stay paused when it's turned back on.
  const [keptPaused, setKeptPaused] = useState<string[]>([]);
  const deliveryChildren = (delivery: DeliverySnapshot) => [...delivery.adSets, ...delivery.ads];
  const activationCapped = !!activationDelivery && deliveryChildren(activationDelivery).every(child => child.status === "PAUSED");
  const activationReady = !!activationDelivery && (activationCapped || deliveryChildren(activationDelivery).every(child => child.status === "ACTIVE" || keptPaused.includes(child.id)));
  const activationCapPaise = Math.round((activationReview?.daily_budget ?? 0) * 100) * capDays;
  // #245/#759: a business funded on Meta runs only capped, within the account's spending limit when it has one.
  const activationFunded = !activationFunding
    || (activationCapped && (activationFunding.spendCapPaise > 0 ? freeRoomPaise(activationFunding) >= activationCapPaise : !spendLimitRequired));
  // #419 item 2: edits that restart Meta's learning (a capped run's new ad set, a long pause); never block.
  const learningWarnings = activationReview && activationLearning && activationDelivery
    ? activationWarnings({ capDays: activationCapped ? capDays : null, dailyBudgetRupees: activationReview.daily_budget ?? 0, ...activationLearning })
    : [];
  const [statusChangingId, setStatusChangingId] = useState<string | null>(null);
  const changing = useRef(new Set<string>());
  // #3264: set after an activation is accepted, so the owner sees what happens next.
  const [launched, setLaunched] = useState(false);

  async function buildActivationDigest(campaign: Campaign, connection: ConnectionDTO, delivery: DeliverySnapshot, days?: number): Promise<string> {
    const payload = activationConfirmationPayload(campaign, connection, delivery, days);
    if (!crypto.subtle) throw new OwnerMessage(tn("goLive.confirmUnavailable"));
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  async function openActivationReview(campaign: Campaign, connection: ConnectionDTO, refreshing = false) {
    try {
      const deliveryResponse = await fetch(`/api/campaigns/${campaign.id}`, { cache: "no-store", signal: AbortSignal.timeout(REVIEW_TIMEOUT_MS) });
      const review = await deliveryResponse.json() as { delivery?: unknown; funding?: unknown; spendLimitRequired?: unknown; learning?: { costPerResultRupees?: unknown; pausedAt?: unknown }; keptPaused?: unknown; error?: string };
      if (!deliveryResponse.ok) throw new OwnerMessage(review.error ?? tn("goLive.deliveryReviewUnavailable"));
      const delivery = campaignDeliverySnapshotSchema.parse(review.delivery);
      const funding = review.funding === undefined ? null : accountFundingSchema.parse(review.funding);
      // #208: a capped run needs only cap + GST; one day opens the dialog, PATCH enforces the chosen days.
      const capped = deliveryChildren(delivery).every(child => child.status === "PAUSED");
      if (!funding) {
        const response = await fetch(`/api/payments/customer-balance?businessId=${encodeURIComponent(campaign.business_id)}&campaignId=${encodeURIComponent(campaign.id)}${capped ? "&capDays=1" : ""}`, { cache: "no-store", signal: AbortSignal.timeout(REVIEW_TIMEOUT_MS) });
        if (!response.ok) throw new OwnerMessage(tn("goLive.fundsReconcile"));
      }
      const digest = await buildActivationDigest(campaign, connection, delivery);
      setReviewConnection(connection);
      setActivationDigest(digest);
      setActivationDelivery(delivery);
      setActivationFunding(funding);
      setSpendLimitRequired(review.spendLimitRequired !== false);
      setKeptPaused(Array.isArray(review.keptPaused) ? review.keptPaused.filter((id): id is string => typeof id === "string" && /^\d+$/.test(id)) : []);
      setActivationLearning({
        costPerResultRupees: typeof review.learning?.costPerResultRupees === "number" ? review.learning.costPerResultRupees : null,
        pausedAt: typeof review.learning?.pausedAt === "string" ? review.learning.pausedAt : null,
        now: currentTime(),
      });
      setActivationReview(campaign);
      if (!refreshing) setReviewOpens((opens) => opens + 1);
      setConnectOpen(false);
    } catch (reason) {
      setActivationDigest(null);
      setActivationDelivery(null);
      setActivationFunding(null);
      setActivationLearning(null);
      setActivationReview(null);
      const message = reason instanceof OwnerMessage ? reason.message : tc("notices.precheckFailed");
      // Resume was tapped on the card; Refresh review on the panel at the top, next to the page banner.
      if (refreshing) setError(message);
      else setCardError({ id: campaign.id, message });
    }
  }

  async function setCampaignStatus(c: Campaign, next: "active" | "paused", confirmed = false) {
    setCardError(null);
    if (next === "active" && !confirmed) {
      setConnectionIntent({ kind: "review_activation", campaignId: c.id });
      // #1333: a healthy connection goes straight to the activation review; the dialog is only for something to fix.
      const connection = await createMetaConnectClient().status(business.id).catch(() => null);
      if (connection?.authorization === "connected" && connection.selected && connection.capabilities?.canActivate?.state === "available") {
        await openActivationReview(c, connection);
        return;
      }
      setConnectOpen(true);
      return;
    }
    if (next === "active" && (!activationDigest || !reviewConnection || !activationDelivery || !activationReady)) {
      setError(tn("goLive.reviewConnection"));
      return;
    }
    const reviewedDays = next === "active" && activationCapped ? capDays : undefined;
    const reviewedDigest = reviewedDays ? await buildActivationDigest(c, reviewConnection!, activationDelivery!, reviewedDays) : activationDigest;
    const reviewedConnection = reviewConnection;
    // Activation is confirmed from the review panel at the top; a pause is tapped on the card.
    // #3310: one change per campaign at a time, so a double tap sends one call.
    if (changing.current.has(c.id)) return;
    changing.current.add(c.id);
    const retry = () => void setCampaignStatus(c, next, confirmed);
    const fail = (message: string, adsManager = false) => confirmed ? setError(message) : setCardError({ id: c.id, message, adsManager, retry });
    setStatusChangingId(c.id);
    clearErrors();
    // The card shows the new state at once; a failed call puts the old one back.
    setCampaigns((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: next } : x)));
    const rollBack = () => setCampaigns((prev) => prev.map((x) => (x.id === c.id && x.status === next ? { ...x, status: c.status } : x)));
    try {
      const res = await fetch(`/api/campaigns/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next === "active"
          ? buildActivationPatch(reviewedDigest!, reviewedConnection!.generation, reviewedDays)
          : { status: "paused" }),
      });
      if (res.ok) {
        setNotice(next === "active"
          ? reviewedDays
            ? `Activated with a ${formatMoney((c.daily_budget ?? 0) * reviewedDays)} total limit on Meta for ${reviewedDays} ${reviewedDays === 1 ? "day" : "days"}. Meta reviews the ads before they deliver.`
            : "Activation requested. Check Meta for effective delivery and eligibility."
          : tc("notices.paused"));
        if (next === "active") {
          setLaunched(true);
          setActivationReview(null);
          setActivationDigest(null);
          setActivationDelivery(null);
          setReviewConnection(null);
        }
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
        rollBack();
        fail(data.error ?? tc("notices.updateFailed"), data.code === "META_REAUTH" && Boolean(c.meta_campaign_id));
      }
    } catch {
      rollBack();
      fail(tc("notices.updateOffline"));
    } finally {
      changing.current.delete(c.id);
      setStatusChangingId(null);
    }
  }

  return {
    activationReviewRef, activationReview, setActivationReview, reviewConnection, setReviewConnection, activationDigest, activationDelivery, activationFunding,
    activationCapped, activationReady, activationFunded, activationCapPaise, learningWarnings, spendLimitRequired, capDays, setCapDays,
    keptPaused, statusChangingId, launched, setLaunched, openActivationReview, setCampaignStatus,
  };
}
