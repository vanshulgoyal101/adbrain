"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { savePendingIdea } from "@/lib/ideas/pending";
import { useNoticeGroup } from "@/i18n/notices";

/** Opens Create with this idea's goal; a new visitor signs up first and lands there after. */
export function MakeOneLikeThis({ goal, className }: { goal: string; className?: string }) {
  const tx = useNoticeGroup("studioTexts");
  return (
    <Link href="/create" className={className} onClick={() => savePendingIdea(goal)}>
      {tx("makeOneLikeThis")} <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}
