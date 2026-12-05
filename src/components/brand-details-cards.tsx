"use client";
import { useNotices, useNoticeGroup } from "@/i18n/notices";

import { OWNER_WORDS } from "@/lib/copy/owner-words";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { PhoneField } from "@/components/ui/phone-field";
import { TokenField } from "@/components/ui/token-field";
import { Input } from "@/components/ui/input";
import { Field, ONE_LINE_CLASS, oneLine } from "@/components/brand-field";
import { BrandLookFields } from "@/components/brand-look-fields";
import { LANGUAGE_SUGGESTIONS, type FieldsState } from "@/lib/brand/form-fields";

export function BrandContactAndDetailsCards({ fields, set, errors }: {
  fields: FieldsState;
  set: <K extends keyof FieldsState>(key: K, value: string) => void;
  errors: Partial<Record<string, string>>;
}) {
  const tx = useNoticeGroup("brandTexts");
  const tn = useNotices();
  return (
    <>
      <div id="brand-contact" className="scroll-mt-6">
      <Card>
        <CardHeader>
          <CardTitle as="h2">{tx("contactDetails")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <p className="text-sm text-slate-500 sm:col-span-2">
            Shown on your ads so people can reach you. The phone number appears
            on the generated poster.
          </p>
          <Field label="Phone" error={errors.phone}>
            <PhoneField
              name="phone"
              value={fields.phone}
              onChange={(v) => set("phone", v)}
              invalid={Boolean(errors.phone)}
            />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input
              name="email"
              type="email"
              value={fields.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="hello@yourbusiness.com"
              aria-invalid={errors.email ? true : undefined}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Address">
              <Textarea
                name="address"
                rows={2}
                className={ONE_LINE_CLASS}
                value={fields.address}
                onChange={(e) => set("address", oneLine(e.target.value))}
                placeholder={tn("labels.addressExample")}
              />
            </Field>
          </div>
        </CardContent>
      </Card>
      </div>

      <div id="brand-creative" className="scroll-mt-6">
      <Card>
        <CardHeader>
          <CardTitle as="h2">{tx("brandDetails")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {/* #681: what ads need first (area, offer); styling after, so a phone reaches them sooner. */}
          <Field label="Locations served">
            <TokenField
              name="locations"
              value={fields.locations}
              onChange={(v) => set("locations", v)}
              placeholder={tn("labels.cityHint")}
            />
          </Field>
          <Field label="Target audience">
            <Textarea
              name="target_audience"
              rows={2}
              className={ONE_LINE_CLASS}
              value={fields.target_audience}
              onChange={(e) => set("target_audience", oneLine(e.target.value))}
              placeholder="the customers you most want to reach"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Offers" hint="one per line">
              <Textarea
                name="offers"
                rows={2}
                value={fields.offers}
                onChange={(e) => set("offers", e.target.value)}
                placeholder={"Free site survey this month"}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label={OWNER_WORDS.usps} hint="one per line">
              <Textarea
                name="usps"
                rows={3}
                value={fields.usps}
                onChange={(e) => set("usps", e.target.value)}
                placeholder={"25-year warranty\nSubsidy paperwork handled\n500+ installations"}
              />
            </Field>
          </div>
          <Field label="Languages">
            <TokenField
              name="languages"
              value={fields.languages}
              onChange={(v) => set("languages", v)}
              suggestions={LANGUAGE_SUGGESTIONS}
              placeholder={tn("labels.languageHint")}
            />
          </Field>
          <BrandLookFields fields={fields} set={set} errors={errors} />
        </CardContent>
      </Card>
      </div>
    </>
  );
}
