"use client";

import { useEffect, useState } from "react";
import { withInboxFilters, type InboxUrlFilters } from "@/lib/leads/inbox-url";

/** #3315: the status and campaign filters, written to the address bar so Back, a refresh and a shared link keep them. */
export function useInboxFilters(initial: InboxUrlFilters) {
  const [status, setStatus] = useState<string>(initial.status);
  const [campaign, setCampaign] = useState(initial.campaign);
  useEffect(() => {
    const next = withInboxFilters(window.location.search, { status: status as InboxUrlFilters["status"], campaign });
    if (next !== window.location.search) window.history.replaceState(window.history.state, "", `${window.location.pathname}${next}${window.location.hash}`);
  }, [status, campaign]);
  return { status, setStatus, campaign, setCampaign };
}
