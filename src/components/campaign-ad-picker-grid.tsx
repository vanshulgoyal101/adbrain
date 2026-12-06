"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ChooseAds, type ChoosableAd } from "@/components/choose-ads";
import { campaignsTranslator, type Words } from "@/i18n/words";

const PHONE_PICKER_ADS = 6;

export function CampaignAdPickerGrid({ ads, selected, dailyBudgetInr, words, onSelectionChange, renderAd }: {
  ads: ChoosableAd[];
  selected: string[];
  dailyBudgetInr: number;
  words?: Words<"campaigns">;
  onSelectionChange: (ids: string[]) => void;
  renderAd: (choice: ChoosableAd, selected: boolean, onToggle: () => void) => ReactNode;
}) {
  const [showAllAds, setShowAllAds] = useState(false);
  const selectedIds = new Set(selected);
  const hasHiddenAds = ads.some((ad, index) => index >= PHONE_PICKER_ADS && !selectedIds.has(ad.id));

  return (
    <>
      <ChooseAds
        ads={ads}
        selected={selected}
        maxAds={null}
        dailyBudgetInr={dailyBudgetInr}
        words={words}
        onSelectionChange={onSelectionChange}
        itemClassName={(_ad, _isSelected, index) =>
          !showAllAds && index >= PHONE_PICKER_ADS && !selectedIds.has(_ad.id) ? "max-sm:hidden" : undefined}
        renderAd={renderAd}
      />
      {!showAllAds && hasHiddenAds && (
        <Button type="button" size="sm" variant="ghost" onClick={() => setShowAllAds(true)} className="mt-2 h-11 w-full sm:hidden">
          {campaignsTranslator(words)("picker.choose.showAll", { count: ads.length })}
        </Button>
      )}
    </>
  );
}
