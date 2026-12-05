"use client";

import { type ChoosableAd } from "@/components/choose-ads";
import { LivePicture, type PicturePreview } from "@/components/live-picture";
import { PickerAdTile } from "@/components/picker-ad-tile";
import { CampaignAdPickerGrid } from "@/components/campaign-ad-picker-grid";
import { campaignsTranslator, type Words } from "@/i18n/words";
import type { Creative } from "@/lib/types";

export function CampaignAdPicker({ ads, selected, dailyBudgetInr, videoAssetIds, words, editingAdId, adPicture, hasPlacedError, hasPilotLimitError, onSelectionChange, onEditAd }: {
  ads: Creative[];
  selected: string[];
  dailyBudgetInr: number;
  videoAssetIds: string[];
  words?: Words<"campaigns">;
  editingAdId: string | null;
  adPicture: PicturePreview | null;
  hasPlacedError: boolean;
  hasPilotLimitError: boolean;
  onSelectionChange: (ids: string[]) => void;
  onEditAd: (id: string) => void;
}) {
  const t = campaignsTranslator(words);
  const adsById = new Map(ads.map((ad) => [ad.id, ad]));
  const chooserAds: ChoosableAd[] = ads.map((ad) => ({
    id: ad.id,
    kind: ad.media_asset_id ? videoAssetIds.includes(ad.media_asset_id) ? "video" : "photo" : "adbrain",
    imageUrl: ad.image_url,
    title: ad.headline?.trim() || t("picker.thisAd"),
  }));
  const describedBy = [
    hasPlacedError ? "ads-error" : null,
    hasPilotLimitError ? "pilot-limit-error" : null,
  ].filter(Boolean).join(" ") || undefined;

  return (
    <>
      <div id="campaign-ad-picker" className="mt-2">
        <CampaignAdPickerGrid
          ads={chooserAds}
          selected={selected}
          dailyBudgetInr={dailyBudgetInr}
          words={words}
          renderAd={(choice, isSelected, onToggle) => {
            const ad = adsById.get(choice.id);
            if (!ad) return null;
            return <PickerAdTile
              ad={ad}
              selected={isSelected}
              editing={editingAdId === ad.id}
              describedBy={describedBy}
              labels={{
                yours: videoAssetIds.includes(ad.media_asset_id ?? "") ? t("picker.yourVideo") : t("picker.yourPhoto"),
                select: t("picker.selectAd"),
                preview: t("picker.adPreview"),
                edit: t("picker.edit"),
                editAd: (headline) => t("picker.editAd", { headline: headline || t("picker.thisAd") }),
              }}
              livePicture={ad.id === editingAdId && adPicture ? <LivePicture preview={adPicture} /> : null}
              onToggle={onToggle}
              onEdit={() => onEditAd(ad.id)}
            />;
          }}
          onSelectionChange={onSelectionChange}
        />
      </div>
    </>
  );
}
