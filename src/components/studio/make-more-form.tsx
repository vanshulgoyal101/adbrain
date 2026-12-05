"use client";

import type { FormEvent } from "react";
import { ChevronRight, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { AD_LANGUAGES } from "@/lib/languages";
import { useNoticeGroup } from "@/i18n/notices";

export interface MakeMoreFormProps {
  open: boolean;
  brief: string;
  onBrief: (value: string) => void;
  count: number;
  onCount: (value: number) => void;
  language: string;
  onLanguage: (value: string) => void;
  format: string;
  onFormat: (value: string) => void;
  generating: boolean;
  pending: boolean;
  onSubmit: (event: FormEvent) => void;
}

/** The "Make more ads" brief, variants, language and placement form. */
export function MakeMoreForm({ open, brief, onBrief, count, onCount, language, onLanguage, format, onFormat, generating, pending, onSubmit }: MakeMoreFormProps) {
  const tx = useNoticeGroup("studioTexts");
  return (
      <details open={open} className="group">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 text-sm font-medium text-blue-700 [&::-webkit-details-marker]:hidden">
          <ChevronRight size={16} aria-hidden="true" className="transition-transform group-open:rotate-90" />
          {tx("makeMoreAds")}
        </summary>
        <div className="pt-4">
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <div>
                <Label htmlFor="brief">What are we advertising?</Label>
                <p className="mt-1 text-sm text-slate-500">
                  Give the campaign a goal, offer, audience, or moment to build
                  around.
                </p>
              </div>
              <Textarea
                id="brief"
                rows={3}
                value={brief}
                onChange={(e) => onBrief(e.target.value)}
                placeholder="e.g. Festive-season offer for customers in Pune. Emphasise the savings and a free consultation."
              />
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="count">{tx("variants")}</Label>
                <select
                  id="count"
                  value={count}
                  onChange={(e) => onCount(Number(e.target.value))}
                  className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="language">{tx("language")}</Label>
                <select
                  id="language"
                  value={language}
                  onChange={(e) => onLanguage(e.target.value)}
                  className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none"
                >
                  {AD_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="format">{tx("placement")}</Label>
                <select id="format" value={format} onChange={(event) => onFormat(event.target.value)} className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none">
                  <option value="portrait">Feed 4:5</option>
                  <option value="square">Square 1:1</option>
                  <option value="story">Story 9:16</option>
                  <option value="landscape">Landscape 1.91:1</option>
                </select>
              </div>
              <Button type="submit" data-product-event="creative.generate" disabled={generating}>
                {generating ? <Spinner /> : pending ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                {generating ? "Working..." : pending ? "Check saved results" : "Generate ads"}
              </Button>
            </div>
          </form>
        </div>
      </details>
  );
}
