"use client";

import { useCallback, useState } from "react";
import { type PrepareReviewState } from "@/components/campaigns/prepare-review-panel";
import { type VideoPreparationState } from "@/components/video-prepare";
import type { PicturePreview } from "@/components/live-picture";
import { sameAdText, savedAdText, type AdText, type CopyEditNotes } from "@/components/creative-copy-editor";
import type { Creative } from "@/lib/types";
import { campaignsTranslator } from "@/i18n/words";

export type AdPickerStateContext = {
  approved: Creative[];
  editedAds: Record<string, Creative>;
  prepareReview: PrepareReviewState | null;
  selected: Set<string>;
  showComposer: boolean;
  creationMode: string;
  connectedForDraft: boolean;
  videoAssetIds: string[];
  tc: ReturnType<typeof campaignsTranslator>;
};

export function useAdPickerState(c: AdPickerStateContext) {
  const { approved, editedAds, prepareReview, selected, showComposer, creationMode, connectedForDraft, videoAssetIds, tc } = c;
  const [rewritingAsks, setRewritingAsks] = useState(false);
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adEditNotes, setAdEditNotes] = useState<{ id: string; notes: CopyEditNotes } | null>(null);
  const [adDraft, setAdDraft] = useState<AdText | null>(null);
  const [adPicture, setAdPicture] = useState<PicturePreview | null>(null);
  const savedPickerAds = approved.map((c) => editedAds[c.id] ?? c);
  const editingAd = savedPickerAds.find((c) => c.id === editingAdId) ?? null;
  const adDraftUnsaved = editingAd !== null && ((adDraft !== null && !sameAdText(adDraft, savedAdText(editingAd))) || adPicture !== null);
  // While editing, the tile previews the unsaved headline (#387).
  const pickerAds = savedPickerAds.map((c) => (c.id === editingAdId && adDraft ? { ...c, headline: adDraft.headline } : c));
  const previewCreativeIds = prepareReview?.draft.input.creativeIds ?? [...selected];
  const previewAds = previewCreativeIds.flatMap((id) => {
    const ad = pickerAds.find((creative) => creative.id === id);
    return ad ? [ad] : [];
  });
  const selectedVideoItems = showComposer && creationMode === "manual" && connectedForDraft
    ? pickerAds.flatMap((ad) => selected.has(ad.id) && ad.media_asset_id && videoAssetIds.includes(ad.media_asset_id)
      ? [{ id: ad.media_asset_id, label: ad.headline?.trim() || tc("picker.thisAd") }] : [])
    : [];
  const selectedVideos = selectedVideoItems.map((item) => item.id);
  const videoKey = [...new Set(selectedVideos)].sort().join(",");
  const [videoProgress, setVideoProgress] = useState<{ key: string; state: VideoPreparationState } | null>(null);
  if (videoProgress && videoProgress.key !== videoKey) setVideoProgress(null);
  const onVideoProgress = useCallback((state: VideoPreparationState) => setVideoProgress({ key: videoKey, state }), [videoKey]);
  const videosReady = selectedVideos.length === 0 || (videoProgress?.key === videoKey && videoProgress.state === "ready");
  return { rewritingAsks, setRewritingAsks, savedPickerAds, videosReady, adDraft, adDraftUnsaved, adEditNotes, adPicture, editingAd, editingAdId, onVideoProgress, pickerAds, previewAds, selectedVideoItems, selectedVideos, setAdDraft, setAdEditNotes, setAdPicture, setEditingAdId };
}
