"use client";

import Link from "next/link";
import { Link2, RefreshCw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { campaignsTranslator } from "@/i18n/words";

type Tc = ReturnType<typeof campaignsTranslator>;

/** The Campaigns page's "connect Meta first" warning with its two ways forward. */
export function CampaignConnectPrompt({ tc, onConnect }: { tc: Tc; onConnect: () => void }) {
  return (
    <div className="space-y-3">
      <Alert variant="warning">
        {tc("header.notConnected")}
      </Alert>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onConnect}>
          <Link2 className="h-4 w-4" aria-hidden="true" /> {tc("header.connect")}
        </Button>
        <Link href="/settings" className="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-slate-700 hover:bg-slate-100">
          {tc("header.openSettings")}
        </Link>
      </div>
    </div>
  );
}

/** A send that Meta may or may not have received: check it, or retry the original once that is allowed. */
export function CampaignRecoveryNotice({ tc, checking, creating, canRetry, onCheck, onRetry }: {
  tc: Tc; checking: boolean; creating: boolean; canRetry: boolean; onCheck: () => void; onRetry: () => void;
}) {
  return (
    <Alert variant="warning">
      {tc("review.notConfirmed")}
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" onClick={onCheck} disabled={checking || creating}>
          <RefreshCw className="h-4 w-4" />{tc("review.checkStatus")}
        </Button>
        {canRetry && (
          <Button size="sm" data-product-event="campaign.create" onClick={onRetry} disabled={creating}>
            <RefreshCw className="h-4 w-4" />{tc("review.retryOriginal")}
          </Button>
        )}
      </div>
    </Alert>
  );
}
