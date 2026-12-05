"use client";
import { useNotices, useNoticeGroup } from "@/i18n/notices";

import { useState } from "react";
import { Wand2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Field } from "@/components/brand-field";
import type { FieldsState } from "@/lib/brand/form-fields";

export function BrandBasicsCard({ fields, set, errors, autofilling, pending, autofill, autofillOnBlur, websiteLink, autofillError, autofillNote }: {
  fields: FieldsState;
  set: <K extends keyof FieldsState>(key: K, value: string) => void;
  errors: Partial<Record<string, string>>;
  autofilling: boolean;
  pending: boolean;
  autofill: (pasted?: string) => Promise<void>;
  autofillOnBlur: () => void;
  websiteLink: string | null;
  autofillError: string | null;
  autofillNote: string | null;
}) {
  const tx = useNoticeGroup("brandTexts");
  const tn = useNotices();
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState("");
  return (
  <div id="brand-identity" className="scroll-mt-6">
  <Card>
    <CardHeader className="flex items-center justify-between gap-4">
      <CardTitle as="h2">{tx("basics")}</CardTitle>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void autofill()}
        disabled={autofilling || pending}
      >
        {autofilling ? <Spinner /> : <Wand2 className="h-4 w-4" />}
        Autofill from website
      </Button>
    </CardHeader>
    <CardContent className="grid gap-4 sm:grid-cols-2">
      <Field label="Business name" required>
        <Input
          name="name"
          required
          value={fields.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder={tn("labels.businessName")}
        />
      </Field>
      <Field label="Website (optional: lets AdBrain fill this page for you)" error={errors.website}>
        <Input
          name="website"
          value={fields.website}
          onChange={(e) => set("website", e.target.value)}
          onBlur={autofillOnBlur}
          placeholder="example.com"
          aria-invalid={errors.website ? true : undefined}
        />
        {!pasteOpen && !fields.website.trim() && (
          <button type="button" onClick={() => setPasteOpen(true)} className="min-h-11 w-fit text-left text-sm font-medium text-blue-700 underline underline-offset-4">
            No website? Paste a bio or listing
          </button>
        )}
        {pasteOpen && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="brand-paste">{tx("autofillHint")}</Label>
            <Textarea id="brand-paste" rows={4} value={pastedText} onChange={(e) => setPastedText(e.target.value)}
              placeholder={tn("labels.pasteAbout")} />
            <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => void autofill(pastedText)} disabled={autofilling || pending || !pastedText.trim()}>
              {autofilling ? <Spinner /> : <Wand2 className="h-4 w-4" />}
              Fill from this text
            </Button>
          </div>
        )}
        {websiteLink && (
          <p className="text-xs text-slate-500">
            Ads link to{" "}
            <a href={websiteLink} target="_blank" rel="noopener noreferrer" className="break-all font-medium text-blue-700 underline underline-offset-2">
              {websiteLink}
            </a>
          </p>
        )}
      </Field>
      <Field label="Industry / business type">
        <Input
          name="vertical"
          value={fields.vertical}
          onChange={(e) => set("vertical", e.target.value)}
          placeholder={tn("labels.businessKind")}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Description">
          <Textarea
            name="description"
            rows={2}
            value={fields.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder={tn("labels.businessDoes")}
          />
        </Field>
      </div>
      {autofillError && (
        <div className="sm:col-span-2">
          <Alert variant="error">{autofillError}</Alert>
        </div>
      )}
      {autofillNote && (
        <div className="sm:col-span-2" aria-live="polite">
          <Alert>{autofillNote}</Alert>
        </div>
      )}
    </CardContent>
  </Card>
  </div>
  );
}
