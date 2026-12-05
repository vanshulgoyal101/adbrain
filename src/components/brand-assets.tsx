"use client";
import { useNotices, useNoticeGroup } from "@/i18n/notices";

import { useRef, useState } from "react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useRouter } from "next/navigation";
import { Trash2, Upload } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { BrandAsset, BrandAssetType } from "@/lib/types";

const BUCKET = "brand-assets";
const MAX_BYTES = 5 * 1024 * 1024;

const TYPE_LABELS: Record<BrandAssetType, string> = {
  logo: "Logo",
  product_photo: "Product photo",
  past_ad: "Past ad",
};

function sanitize(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// The browser database client is only needed once the owner uploads or deletes: its own chunk, loaded on demand.
const loadSupabase = () => import("@/lib/supabase/client").then(({ createClient }) => createClient());

export function BrandAssets({
  businessId,
  initialAssets,
}: {
  businessId: string;
  initialAssets: BrandAsset[];
}) {
  const tx = useNoticeGroup("brandTexts");
  const tn = useNotices();
  const router = useRouter();
  const [assets, setAssets] = useState<BrandAsset[]>(initialAssets);
  const [type, setType] = useState<BrandAssetType>("logo");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError(tn("brand.chooseFile"));
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError(tn("brand.fileType"));
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(tn("brand.fileTooBig", { mb: MAX_BYTES / 1024 / 1024 }));
      return;
    }

    setUploading(true);
    try {
      const supabase = await loadSupabase();
      const path = `${businessId}/${type}/${crypto.randomUUID()}-${sanitize(file.name)}`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type || undefined,
          upsert: false,
        });
      if (upErr) {
        setError(tn("brand.uploadFailed"));
        return;
      }

      const url = supabase.storage.from(BUCKET).getPublicUrl(path).data
        .publicUrl;

      const { data: row, error: insErr } = await supabase
        .from("brand_assets")
        .insert({
          business_id: businessId,
          type,
          url,
          notes: notes.trim() || null,
        })
        .select("*")
        .single();
      if (insErr || !row) {
        const { error: cleanupError } = await supabase.storage.from(BUCKET).remove([path]);
        setError(cleanupError ? tn("brand.saveCleanupFailed") : tn("brand.saveFailed"));
        return;
      }

      setAssets((prev) => [row, ...prev]);
      setNotes("");
      setFileName(null);
      if (fileRef.current) fileRef.current.value = "";
      if (type === "logo") {
        const { data: updated, error: logoError } = await supabase
          .from("businesses")
          .update({ logo_url: url })
          .eq("id", businessId)
          .select("id")
          .maybeSingle();
        if (logoError || !updated) setError(tn("brand.logoNotSet"));
      }
    } catch {
      setError(tn("brand.somethingWrong"));
    } finally {
      setUploading(false);
      router.refresh();
    }
  }

  async function remove(asset: BrandAsset) {
    if (uploading || deleting) return;
    if (!(await confirm({ title: "Delete this asset?", confirmLabel: "Delete asset", tone: "danger" }))) return;
    setError(null);
    setDeleting(true);
    try {
      const supabase = await loadSupabase();
      const prefix = `/storage/v1/object/public/${BUCKET}/`;
      const pathname = new URL(asset.url).pathname;
      const path = pathname.startsWith(prefix) ? decodeURIComponent(pathname.slice(prefix.length)) : "";
      const { error: logoError } = await supabase.from("businesses")
        .update({ logo_url: null }).eq("id", businessId).eq("logo_url", asset.url);
      if (logoError) {
        setError(tn("brand.logoNotCleared"));
        return;
      }
      const { data: deleted, error: delErr } = await supabase
        .from("brand_assets")
        .delete()
        .eq("id", asset.id)
        .eq("business_id", businessId)
        .select("id")
        .maybeSingle();
      if (delErr || !deleted) {
        setError(delErr ? tn("brand.deleteFailed") : tn("brand.alreadyGone"));
        return;
      }
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      if (path.startsWith(`${businessId}/`)) {
        const { error: storageError } = await supabase.storage.from(BUCKET).remove([path]);
        if (storageError) setError(tn("brand.fileNotCleared"));
      }
    } catch {
      setError(tn("brand.somethingWrong"));
    } finally {
      setDeleting(false);
      router.refresh();
    }
  }

  return (
    <Card>
      {confirmDialog}
      <CardHeader>
        <CardTitle as="h2">{tx("brandAssets")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <form onSubmit={onUpload} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="asset-type">{tx("assetType")}</Label>
              <select
                id="asset-type"
                value={type}
                onChange={(e) => setType(e.target.value as BrandAssetType)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none"
              >
                {(Object.keys(TYPE_LABELS) as BrandAssetType[]).map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label>Notes (optional)</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. main logo, dark background"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="asset-file">{tx("imageFile")}</Label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="asset-file"
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
                className="min-h-11 w-full min-w-0 max-w-full text-sm text-slate-600 sm:w-auto file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-slate-200"
              />
              <Button type="submit" variant="outline" data-product-event="asset.upload" disabled={uploading || deleting}>
                {uploading ? <Spinner /> : <Upload className="h-4 w-4" />}
                Upload
              </Button>
            </div>
            {fileName && (
              <p className="text-xs text-slate-400">Selected: {fileName}</p>
            )}
          </div>
          {error && <Alert variant="error">{error}</Alert>}
        </form>

        {assets.length === 0 ? (
          <p className="text-sm text-slate-500">
            No assets yet. Add your logo and 1–3 real photos of your team,
            premises or finished work; Create uses them as references for ad
            images. You can skip this and add them later.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {assets.map((a) => (
              <div
                key={a.id}
                className="group relative overflow-hidden rounded-lg border border-slate-200"
              >
                <div className="aspect-square bg-slate-100">
                  <img
                    src={a.url}
                    alt={a.notes ?? TYPE_LABELS[a.type]}
                    className="h-full w-full object-contain"
                    loading="lazy"
                  />
                </div>
                <Badge className="absolute left-1.5 top-1.5 bg-black/60 text-white backdrop-blur">
                  {TYPE_LABELS[a.type]}
                </Badge>
                <button
                  type="button"
                  onClick={() => remove(a)}
                  data-product-event="asset.delete"
                  disabled={uploading || deleting}
                  aria-label={tx("deleteAsset")}
                  // #1156: a 44 px button in the corner; the dark square inside stays 28 px (visible on touch).
                  className="absolute right-0 top-0 grid h-11 w-11 place-items-start justify-items-end p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-sm:p-0 max-sm:opacity-100"
                >
                  <span className="rounded-md bg-black/60 p-1.5 max-sm:rounded-none max-sm:rounded-bl-md"><Trash2 className="h-4 w-4" /></span>
                </button>
                {a.notes && (
                  <p className="truncate px-2 py-1.5 text-xs text-slate-500">
                    {a.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
