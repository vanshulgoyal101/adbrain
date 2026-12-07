"use client";

import Link from "next/link";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import type { SpendEvaluation } from "@/lib/campaign/spend";
import { formatCap } from "@/lib/campaign/spend";
import { useNotices } from "@/i18n/notices";

/** A dashboard banner shown only when spend is approaching or over the cap. */
export function SpendStatusBanner({
  evaluation,
}: {
  evaluation: SpendEvaluation;
}) {
  const tn = useNotices();
  if (evaluation.status !== "approaching" && evaluation.status !== "over") {
    return null;
  }
  const over = evaluation.status === "over";
  const currency = evaluation.currency ?? "INR";
  const Icon = over ? ShieldAlert : AlertTriangle;
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
        over
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-amber-200 bg-amber-50 text-amber-800"
      }`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">
          {over
            ? tn("labels.spendOverTitle", { cap: formatCap(evaluation.capRupees ?? 0, currency) })
            : tn("labels.spendNearTitle", { pct: evaluation.pct })}
        </p>
        <p className="mt-0.5">
          {tn(over ? "labels.spendUsedOver" : "labels.spendUsedNear", {
            used: formatCap(evaluation.usedRupees, currency),
            cap: formatCap(evaluation.capRupees ?? 0, currency),
            left: formatCap(evaluation.headroomRupees, currency),
          })}{" "}
          <Link href="/settings" className="font-medium underline">
            {tn("labels.manageGuardrails")}
          </Link>
        </p>
      </div>
    </div>
  );
}
