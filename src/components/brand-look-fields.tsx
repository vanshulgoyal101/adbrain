"use client";

import { useEffect, useRef } from "react";
import { Field, ONE_LINE_CLASS, oneLine } from "@/components/brand-field";
import { ColorField } from "@/components/ui/color-field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { OWNER_WORDS } from "@/lib/copy/owner-words";
import { BRAND_FONTS, brandFontId } from "@/lib/brand/fonts";

interface LookFields {
  brand_voice: string;
  primary_color: string;
  secondary_color: string;
  font: string;
  logo_url: string;
}

/** #2978: how the ads look and sound, folded away on a phone so offer, price and area come first. */
export function BrandLookFields({ fields, set, errors }: {
  fields: LookFields;
  set: (key: keyof LookFields, value: string) => void;
  errors: Partial<Record<string, string>>;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const logoError = Boolean(errors.logo_url);
  // Open once when a logo problem appears; never closes again under the owner's hands.
  useEffect(() => { if (logoError && details.current) details.current.open = true; }, [logoError]);
  return (
    <details ref={details} className="group min-w-0 sm:col-span-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-lg text-sm font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        Voice, colours, font and logo (optional)
      </summary>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <Field label="Brand voice">
            <Textarea
              name="brand_voice"
              rows={2}
              className={ONE_LINE_CLASS}
              value={fields.brand_voice}
              onChange={(e) => set("brand_voice", oneLine(e.target.value))}
              placeholder="friendly, trustworthy, no-jargon"
            />
          </Field>
          <Field label="Primary color">
            <ColorField
              name="primary_color"
              value={fields.primary_color}
              onChange={(v) => set("primary_color", v)}
              placeholder="#2563EB"
            />
          </Field>
          <Field label="Secondary color">
            <ColorField
              name="secondary_color"
              value={fields.secondary_color}
              onChange={(v) => set("secondary_color", v)}
              placeholder="#F59E0B"
            />
          </Field>
          <Field label="Font" hint="used on generated posters">
            <Select
              name="font"
              value={brandFontId(fields.font)}
              onChange={(e) => set("font", e.target.value)}
            >
              {BRAND_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={OWNER_WORDS.logoUrl} error={errors.logo_url}>
            <Input
              name="logo_url"
              type="url"
              value={fields.logo_url}
              onChange={(e) => set("logo_url", e.target.value)}
              placeholder="https://…/logo.png"
              aria-invalid={errors.logo_url ? true : undefined}
            />
          </Field>
      </div>
    </details>
  );
}
