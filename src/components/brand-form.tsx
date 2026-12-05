"use client";

import { useActionState, useRef, useState, type ReactNode } from "react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { saveBusiness } from "@/app/(app)/brand/actions";
import { BrandPreview } from "@/components/brand-preview";
import { normalizeWebsite, validateBrandFields } from "@/lib/brand/validation";
import type { Business } from "@/lib/types";
import type { BrandExtraction } from "@/lib/templates/ads";
import { BrandSaveBar, type BrandSaveState } from "@/components/brand-save-bar";
import { BrandBasicsCard } from "@/components/brand-basics-card";
import { BrandContactAndDetailsCards } from "@/components/brand-details-cards";
import { type FieldsState, fromBusiness, autofillSummary, firstLine } from "@/lib/brand/form-fields";
import { useLeaveGuard } from "@/components/brand-leave-guard";
import { keepFocusedFieldVisible } from "@/components/brand-form-mobile";
import { useNotices, useNoticeGroup } from "@/i18n/notices";

/** Common ad languages — a shortcut, not a limit; any value is allowed. */
export function BrandForm({ business, photoCount = 0, trackingCard }: { business: Business | null; photoCount?: number; trackingCard?: ReactNode }) {
  const tx = useNoticeGroup("brandTexts");
  const tn = useNotices();
  const [form, setForm] = useState(() => ({ fields: fromBusiness(business), revision: 0 }));
  const { fields, revision } = form;
  function setFields(update: (current: FieldsState) => FieldsState) {
    setForm(current => {
      const next = update(current.fields);
      return next === current.fields ? current : { fields: next, revision: current.revision + 1 };
    });
  }
  const [state, formAction, pending] = useActionState<BrandSaveState, FormData>(
    async (previous, formData) => {
      const submittedRevision = revision;
      const result = await saveBusiness(previous, formData);
      return result.ok ? { ...result, submittedRevision } : result;
    },
    { ok: false },
  );
  const [autofilling, setAutofilling] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  useLeaveGuard(
    revision > 0 && !(state.ok && state.submittedRevision === revision),
    confirm,
    { title: tx("leaveTitle"), description: tx("leaveBody"), confirmLabel: tx("leaveConfirm"), cancelLabel: tx("leaveStay") },
  );
  const [autofillError, setAutofillError] = useState<string | null>(null);
  const [autofillNote, setAutofillNote] = useState<string | null>(null);
  const websiteRevision = useRef(0);
  const autoTried = useRef<string | null>(null);
  const [savedLogo, setSavedLogo] = useState(business?.logo_url ?? "");
  const incomingLogo = business?.logo_url ?? "";
  if (savedLogo !== incomingLogo) {
    setSavedLogo(incomingLogo);
    setFields((current) => current.logo_url === savedLogo ? { ...current, logo_url: incomingLogo } : current);
  }

  // Mirrors the server action's checks so problems surface before submitting.
  const errors = Object.fromEntries(
    validateBrandFields(fields).map((i) => [i.field, i.message]),
  ) as Partial<Record<string, string>>;
  const previewMessage =
    firstLine(fields.offers) ||
    firstLine(fields.usps) ||
    fields.description.trim() ||
    tn("brandForm.addOffer");
  const areas = fields.locations.split("\n").map((part) => part.trim()).filter(Boolean);
  // Each fact on its own line: audience text often names the area too, so a joined sentence read twice.
  const previewFacts: [string, string][] = [
    ["Who", fields.target_audience.trim() || tn("brandForm.notAdded")],
    ["Where", areas.join(", ") || tn("brandForm.notAdded")],
    ...(fields.brand_voice.trim() ? [["Voice", fields.brand_voice.trim()] as [string, string]] : []),
    ...((fields.phone.trim() || fields.website.trim()) ? [["Contact", fields.phone.trim() || fields.website.trim()] as [string, string]] : []),
  ];
  // What Prepare and Meta will use: a bare domain is stored with https:// (#470).
  const websiteLink = normalizeWebsite(fields.website);
  // #681: what ads need, each linking to where it's filled. Brand voice and audience text stay optional.
  const readinessChecks = [
    {
      label: "Business identity",
      ready: Boolean(fields.name.trim() && (fields.description.trim() || fields.vertical.trim())),
      href: "#brand-identity",
    },
    { label: "Audience and area", ready: Boolean(firstLine(fields.locations)), href: "#brand-creative" },
    { label: "Offer or proof point", ready: Boolean(firstLine(fields.usps) || firstLine(fields.offers)), href: "#brand-creative" },
    { label: "Logo", ready: Boolean(fields.logo_url.trim()), href: business ? "#brand-assets" : undefined },
    { label: "Real photos", ready: photoCount > 0, href: business ? "#brand-assets" : undefined },
  ];

  function set<K extends keyof FieldsState>(key: K, value: string) {
    if (key === "website") websiteRevision.current++;
    setFields((f) => ({ ...f, [key]: value }));
  }

  const hasContent = Boolean(
    fields.description ||
      fields.brand_voice ||
      fields.target_audience ||
      fields.usps ||
      fields.offers,
  );

  /** #1025: leaving the Website field of an empty Brand runs autofill once for that address. */
  function autofillOnBlur() {
    const url = fields.website.trim();
    if (hasContent || autofilling || pending || !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(url)) return;
    if (autoTried.current === url.toLowerCase()) return;
    autoTried.current = url.toLowerCase();
    void autofill();
  }

  /** #1317: from the website, or from text pasted instead (an Instagram bio, a Google listing). */
  async function autofill(pasted?: string) {
    setAutofillError(null);
    setAutofillNote(null);
    if (pasted === undefined && !fields.website.trim()) {
      setAutofillError(tn("brandForm.enterWebsite"));
      return;
    }
    if (
      hasContent &&
      !(await confirm({ title: "Replace what you've filled in?", description: `Autofill replaces some fields you've already filled with what it finds ${pasted === undefined ? "on your website" : "in the text"}.`, confirmLabel: "Autofill" }))
    ) {
      return;
    }
    setAutofilling(true);
    const revision = websiteRevision.current;
    try {
      const res = await fetch("/api/brand/autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // #650: usage is logged on the business once it exists.
        body: JSON.stringify({ ...(pasted === undefined ? { url: fields.website } : { text: pasted }), ...(business ? { businessId: business.id } : {}) }),
        signal: AbortSignal.timeout(50_000),
      });
      const data = (await res.json()) as {
        extraction?: BrandExtraction;
        error?: string;
      };
      if (!res.ok) {
        setAutofillError(data.error ?? tn("brandForm.readFailed"));
        return;
      }
      if (pasted === undefined && revision !== websiteRevision.current) {
        setAutofillError(tn("brandForm.websiteChanged"));
        return;
      }
      const e = data.extraction ?? {};
      const extracted: Partial<FieldsState> = {
        description: e.description,
        vertical: e.vertical,
        brand_voice: e.brand_voice,
        primary_color: e.primary_color,
        secondary_color: e.secondary_color,
        target_audience: e.target_audience,
        usps: e.usps?.length ? e.usps.join("\n") : undefined,
        offers: e.offers?.length ? e.offers.join("\n") : undefined,
        languages: e.languages?.length ? e.languages.join("\n") : undefined,
        // #1037: proposed as removable chips; nothing is saved until the owner taps Save.
        locations: e.locations?.length ? e.locations.join("\n") : undefined,
        phone: e.phone,
        // #1379: a name the owner already typed stays.
        name: fields.name.trim() ? undefined : e.name,
      };
      setFields((current) => {
        const merged = { ...current };
        for (const key of Object.keys(extracted) as (keyof FieldsState)[]) {
          const value = extracted[key];
          if (value != null && current[key] === fields[key]) merged[key] = value;
        }
        return merged;
      });
      setAutofillNote(autofillSummary(extracted, fields, pasted !== undefined));
    } catch {
      setAutofillError(pasted === undefined ? "We couldn't read that page. Type the details in, or try another link." : "We couldn't read that text. Try again in a moment.");
    } finally {
      setAutofilling(false);
    }
  }

  return (
    <form action={formAction} onFocusCapture={keepFocusedFieldVisible} className="flex flex-col gap-6">
      {confirmDialog}
      {business && <input type="hidden" name="id" value={business.id} />}

      <a href="#brand-save" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-blue-700 underline underline-offset-4">
        {tx("jumpToSave")}
      </a>

      <BrandBasicsCard fields={fields} set={set} errors={errors} autofilling={autofilling} pending={pending} autofill={autofill} autofillOnBlur={autofillOnBlur} websiteLink={websiteLink} autofillError={autofillError} autofillNote={autofillNote} />

      {trackingCard}

      <BrandContactAndDetailsCards fields={fields} set={set} errors={errors} />

      {/* #681: on a phone the fields come first; on desktop this panel leads (order-first). */}
      <BrandPreview message={previewMessage} facts={previewFacts} checks={readinessChecks} />

      <BrandSaveBar state={state} revision={revision} pending={pending} autofilling={autofilling} data-product-event="brand.save" />
    </form>
  );
}
