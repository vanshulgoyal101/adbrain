"use client";

import { Inbox, MessageCircle } from "lucide-react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import type { enquiriesTranslator } from "@/i18n/words";

/** No enquiries yet: one action, and never one the owner can't take (#1260). */
export function NoEnquiriesCard({ t, offerAlerts }: { t: ReturnType<typeof enquiriesTranslator>; offerAlerts: boolean }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
        <Inbox className="h-6 w-6 text-slate-300" aria-hidden="true" />
        <p className="max-w-sm font-medium text-slate-700">{t("empty.none")}</p>
        <p className="max-w-sm text-sm text-slate-500">{t("empty.replyFast")}</p>
        {/* #1260 (Designer): one action, and never one the owner can't take. */}
        <Link href={offerAlerts ? "/settings#whatsapp-alerts-title" : "/campaigns"}
          className={offerAlerts
            ? "mt-2 inline-flex min-h-11 items-center gap-2 rounded-md bg-[var(--primary)] px-4 text-sm font-medium text-white"
            : "mt-2 inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"}>
          {offerAlerts ? <><MessageCircle size={16} aria-hidden="true" />{t("empty.alertEach")}</> : t("arrival.campaigns")}
        </Link>
      </CardContent>
    </Card>
  );
}
