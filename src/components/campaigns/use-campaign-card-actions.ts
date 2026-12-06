import type { rejectedMetaMessage } from "@/components/rejected-ads";
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { ConfirmOptions } from "@/components/ui/confirm-dialog";
import type { campaignsTranslator } from "@/i18n/words";
import { refreshNotice } from "@/lib/campaign/campaigns-memory";
import { WAITING_COLUMNS, WAITING_DAYS, waitingByCampaign, type WaitingLeadRow } from "@/lib/leads/waiting";
import type { Campaign, CampaignResult } from "@/lib/types";

type AdReviews = Parameters<typeof rejectedMetaMessage>[0];

type CardError = { id: string; message: string; adsManager?: boolean; retry?: () => void } | null;
type CardNotice = { id: string; message: string } | null;

/** What a campaign card does on its own: refresh from Meta, delete, link to Ads Manager, and the per-card reply and weak-ad state. */
export function useCampaignCardActions({
  tc, adAccountId, campaigns, results, askConfirm, clearErrors, setCampaigns, setResults, setSummaries, setEndedHere, setCardError, setCardNotice,
}: {
  tc: ReturnType<typeof campaignsTranslator>;
  adAccountId: string;
  campaigns: Campaign[];
  results: Record<string, CampaignResult>;
  askConfirm: (options: ConfirmOptions) => Promise<boolean>;
  clearErrors: () => void;
  setCampaigns: Dispatch<SetStateAction<Campaign[]>>;
  setResults: Dispatch<SetStateAction<Record<string, CampaignResult>>>;
  setSummaries: Dispatch<SetStateAction<Record<string, string>>>;
  setEndedHere: Dispatch<SetStateAction<ReadonlySet<string>>>;
  setCardError: (error: CardError) => void;
  setCardNotice: (notice: CardNotice) => void;
}) {
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Record<string, AdReviews>>({});
  async function refresh(id: string) {
    setRefreshingId(id);
    clearErrors();
    setCardError(null);
    setCardNotice(null);
    const previous = results[id];
    try {
      const res = await fetch(`/api/campaigns/${id}/refresh`, {
        method: "POST",
      });
      // A gateway timeout or error page isn't JSON; it is a refresh failure, not "offline".
      const data = (await res.json().catch(() => ({}))) as {
        result?: CampaignResult;
        summary?: string;
        review?: AdReviews | null;
        error?: string;
        protectionConfirmed?: boolean;
        gone?: string;
        campaign?: Campaign | null;
      };
      if (res.status === 410 && data.gone) {
        setEndedHere((ids) => new Set(ids).add(id));
        if (data.campaign) setCampaigns((list) => list.map((item) => (item.id === id ? data.campaign! : item)));
        setCardNotice({ id, message: data.error ?? tc("notices.gone") });
      } else if (res.ok) {
        if (data.result) setResults((p) => ({ ...p, [id]: data.result! }));
        // #1903: Refresh found it paused or its budget changed in Meta Ads Manager.
        if (data.campaign) setCampaigns((list) => list.map((item) => (item.id === id ? data.campaign! : item)));
        setCardNotice({ id, message: refreshNotice(previous, data.result, tc) });
        if (data.summary) setSummaries((p) => ({ ...p, [id]: data.summary! }));
        if (data.review) setReviews((p) => ({ ...p, [id]: data.review! }));
        if (data.protectionConfirmed === false) setCardError({ id, message: tc("notices.protection") });
      } else {
        setCardError({ id, message: data.error ?? tc("notices.refreshFailed") });
      }
    } catch {
      setCardError({ id, message: tc("notices.refreshOffline") });
    } finally {
      setRefreshingId(null);
    }
  }

  function adsLink(campaign: Campaign) {
    const account = (campaign.meta_ad_account_id ?? adAccountId).replace(/^act_/, "").trim();
    const url = new URL("https://adsmanager.facebook.com/adsmanager/manage/campaigns/");
    if (/^\d+$/.test(account)) {
      url.searchParams.set("act", account);
      if (campaign.meta_campaign_id) url.searchParams.set("selected_campaign_ids", campaign.meta_campaign_id);
    }
    return url.toString();
  }

  // #1274: enquiries waiting for a reply by the inbox's rule (#1260), per running campaign (owners read their own leads).
  const [waitingReplies, setWaitingReplies] = useState<Record<string, number>>({});
  // #1274 slice 2c: cards whose sentence already offers the pause; their "Which ad worked" doesn't repeat it.
  const [weakAdCards, setWeakAdCards] = useState<string[]>([]);
  const weakAdShown = useCallback((campaignId: string, shown: boolean) =>
    setWeakAdCards((ids) => shown === ids.includes(campaignId) ? ids : shown ? [...ids, campaignId] : ids.filter((id) => id !== campaignId)), []);
  const liveIds = campaigns.filter(c => c.status === "active").map(c => c.id).sort().join(",");
  useEffect(() => {
    if (!liveIds) return;
    let live = true;
    // The Supabase browser client is a separate chunk (#3263): the list paints first, the waiting counts follow.
    void import("@/lib/supabase/client").then(({ createClient }) => createClient().from("leads").select(WAITING_COLUMNS).in("campaign_id", liveIds.split(","))
      .eq("workflow_status", "new").is("first_contacted_at", null)
      .gte("created_at", new Date(Date.now() - WAITING_DAYS * 86_400_000).toISOString()).limit(500)
      .then(({ data }) => {
        if (!live || !Array.isArray(data)) return;
        setWaitingReplies(waitingByCampaign(data as WaitingLeadRow[]));
      })).catch(() => undefined); // no browser Supabase config (tests)
    return () => { live = false; };
  }, [liveIds]);

  async function deleteCampaign(c: Campaign) {
    if (!(await askConfirm({ title: tc("notices.deleteTitle", { name: c.name ?? tc("card.thisCampaign") }), description: tc("notices.deleteBody"), confirmLabel: tc("card.delete"), tone: "danger" }))) {
      return;
    }
    setDeletingId(c.id);
    clearErrors();
    setCardError(null);
    try {
      const res = await fetch(`/api/campaigns/${c.id}`, { method: "DELETE" });
      if (res.ok) {
        setCampaigns((prev) => prev.filter((x) => x.id !== c.id));
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setCardError({ id: c.id, message: data.error ?? tc("notices.deleteFailed") });
      }
    } catch {
      setCardError({ id: c.id, message: tc("notices.deleteOffline") });
    } finally {
      setDeletingId(null);
    }
  }

  return { refresh, adsLink, deleteCampaign, refreshingId, deletingId, reviews, waitingReplies, weakAdCards, weakAdShown };
}
