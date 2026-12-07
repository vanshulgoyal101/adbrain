"use client";

import { CompactAppLanguage } from "@/components/app-language";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Wand2 } from "lucide-react";
import { phoneProblem } from "@/lib/brand/phone";
import { saveAdLanguage, saveSetupBusiness } from "@/app/(app)/brand/actions";
import { AdLanguageChips } from "@/components/ad-language-chips";
import { defaultAdLanguage, type CreateLanguageId } from "@/lib/languages";
import { SetupSpine, SETUP_STEPS } from "@/components/setup-spine";
import { markMakeTap } from "@/lib/setup/steps";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { clipGraphemes } from "@/lib/text/graphemes";
import {
  PROOF_CHIPS, SETUP_FIELDS, SETUP_FIELD_LIMITS, setupFieldErrors, setupFieldsFrom, setupLocations,
  type SetupBusinessFields, type SetupField, type SetupTextField,
} from "@/lib/brand/setup-fields";
import { MARKET_COUNTRIES, type MarketCountry } from "@/domain/market";
import type { BrandDestination } from "@/lib/brand/usable";
import type { BrandExtraction } from "@/lib/templates/ads";
import type { Business } from "@/lib/types";
import { segmentForCategory } from "@/lib/segments";
import { setupTranslator, type SetupWords } from "@/i18n/setup-words";

const AUTOSAVE_MS = 800;

/** Fields with a helper line under them (the CPO's #1251 words; text in messages `setup.business.fields`). */
/** #3379: the phone error names the rule that failed (Indian mobile, digits, length). */
const PHONE_ERROR_KEYS = { empty: "business.errors.phoneEmpty", format: "business.errors.phoneFormat", india: "business.errors.phoneIndia", length: "business.errors.phoneLength" } as const;
function errorKey(key: SetupField, phone: string) {
  return key === "phone" ? PHONE_ERROR_KEYS[phoneProblem(phone) ?? "length"] : `business.errors.${key}` as "business.errors.name";
}

const HAS_HELPER: Record<SetupTextField, boolean> = { name: false, vertical: false, locations: true, offer: true, phone: true };

/**
 * #1269 (#1251 WS1 step 1): five required fields and an optional selling point (#1966), saved as they type.
 * Everything else on the Brand stays on the full page ("More about your business").
 */
export function SetupBusinessStep({ business, chooseLanguage = false, returning = false, offerWebsite = false, defaultCountry, words }: {
  business: Business | null;
  /** #1934 (CPO #1924): a new campaign after one went live; only the new offer is asked, the rest is folded. */
  returning?: boolean;
  /** #1438: the owner's app language (Settings or the chips above); English without it. */
  words?: SetupWords;
  /** #1641: no app language chosen on this browser yet, so offer English / हिंदी above the step. */
  chooseLanguage?: boolean;
  /** TODO(#2595): Website is internal-only until website launch is live, like the composer's switch; a business already on website still sees it. */
  offerWebsite?: boolean;
  /** #3513: the country a new business starts with (the request's country header); a saved business keeps its own. */
  defaultCountry?: MarketCountry;
}) {
  const t = setupTranslator(words);
  // #1934: a returning owner types this campaign's offer fresh; the last one is the placeholder.
  const [fields, setFields] = useState<SetupBusinessFields>(() => ({ ...setupFieldsFrom(business), ...(!business && defaultCountry ? { country: defaultCountry } : {}), ...(returning ? { offer: "" } : {}) }));
  const lastOffer = business?.offers?.[0] ?? "";
  const [expanded, setExpanded] = useState(!returning);
  const [errors, setErrors] = useState<Partial<Record<SetupField, string>>>({});
  const [adLanguage, setAdLanguage] = useState<CreateLanguageId | null>(null);
  // #1853: decided once per visit. Saving the choice sets the cookie and re-renders with chooseLanguage false;
  // the chooser stays mounted so its Hindi note can show. A reload no longer offers it.
  const [offerLanguage] = useState(chooseLanguage);
  const [saved, setSaved] = useState<"saving" | "saved" | "failed" | null>(null);
  const [autofilling, setAutofilling] = useState(false);
  const [autofillNote, setAutofillNote] = useState<{ ok: boolean; text: string } | null>(null);
  // #1317: a shop with no website fills step 1 from a pasted Instagram bio or Google listing.
  const [pasting, setPasting] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const fieldsRef = useRef(fields);
  const idRef = useRef<string | null>(business?.id ?? null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const dirtyRef = useRef(false);
  const inputRefs = useRef<Partial<Record<SetupField, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const proofSelectionRef = useRef<string | null>(null);
  const segment = segmentForCategory(fields.vertical)?.slug;
  const toWebsite = fields.destination === "website";
  const proofChips = segment === "solar" || segment === "ielts" || segment === "interiors" ? PROOF_CHIPS[segment] : [];

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);
  useLayoutEffect(() => {
    const template = proofSelectionRef.current;
    if (template === null) return;
    proofSelectionRef.current = null;
    const field = inputRefs.current.usp;
    field?.focus();
    const blank = /\{[^}]*\}/.exec(template);
    if (blank) field?.setSelectionRange(blank.index, blank.index + blank[0].length);
  });

  /** Saves the latest fields once any save in flight is done; rejects when it fails. */
  function saveNow(): Promise<void> {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    const run = queueRef.current.catch(() => undefined).then(async () => {
      if (!dirtyRef.current) return;
      const snapshot = fieldsRef.current;
      const uspError = setupFieldErrors(snapshot).usp;
      if (uspError) {
        setErrors((current) => ({ ...current, usp: uspError }));
        setSaved(null);
        throw new Error("incomplete");
      }
      // #3379: a typed phone that isn't usable is shown, never dropped by the save.
      const phoneError = snapshot.phone.trim() ? setupFieldErrors(snapshot).phone : undefined;
      if (phoneError) {
        setErrors((current) => ({ ...current, phone: phoneError }));
        setSaved(null);
        throw new Error("incomplete");
      }
      // A new business needs its name before the first save.
      if (!idRef.current && !snapshot.name.trim()) return;
      dirtyRef.current = false;
      setSaved("saving");
      let result: Awaited<ReturnType<typeof saveSetupBusiness>>;
      try {
        result = await saveSetupBusiness(idRef.current, snapshot);
      } catch {
        result = { ok: false, error: "offline" };
      }
      if (!result.ok) {
        dirtyRef.current = true;
        setSaved("failed");
        throw new Error(result.error);
      }
      idRef.current = result.id;
      setSaved(dirtyRef.current ? "saving" : "saved");
    });
    queueRef.current = run;
    return run;
  }

  function change(next: SetupBusinessFields) {
    fieldsRef.current = next;
    dirtyRef.current = true;
    setFields(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void saveNow().catch(() => undefined), AUTOSAVE_MS);
  }

  function set(key: SetupField, typed: string) {
    const value = clipGraphemes(typed, SETUP_FIELD_LIMITS[key as keyof typeof SETUP_FIELD_LIMITS] ?? typed.length);
    change({ ...fieldsRef.current, [key]: value });
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function beforeLeave() {
    const found = setupFieldErrors(fieldsRef.current);
    // The website box sits above the five fields, so its error comes first (#2646).
    const first = (["website", ...SETUP_FIELDS] as const).find((key) => found[key]) ?? (found.usp ? "usp" : undefined);
    if (first) {
      // A folded field that's now incomplete opens, so the owner sees what to fix.
      if (first !== "offer") setExpanded(true);
      setErrors(found);
      inputRefs.current[first]?.focus();
      throw new Error("incomplete");
    }
    dirtyRef.current = true;
    await saveNow();
    // #1681: a picked ad language is saved before step 2 starts the batch; the default needs no save (step 2 works it out).
    // #3381: a failed save says so and stays; step 2 would otherwise write the ads in the wrong language without a word.
    if (adLanguage && idRef.current) {
      const language = await saveAdLanguage(idRef.current, adLanguage).catch(() => ({ ok: false as const }));
      if (!language.ok) {
        setSaved("failed");
        throw new Error("language");
      }
    }
    const id = idRef.current ?? business?.id;
    if (returning && id) markMakeTap(id);
  }

  async function autofill(pasted?: string) {
    setAutofillNote(null);
    const website = fieldsRef.current.website ?? "";
    if (pasted === undefined && !website.trim()) {
      setAutofillNote({ ok: false, text: t("business.needWebsite") });
      return;
    }
    setAutofilling(true);
    try {
      const res = await fetch("/api/brand/autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(pasted === undefined ? { url: website } : { text: pasted }), ...(idRef.current ? { businessId: idRef.current } : {}) }),
        signal: AbortSignal.timeout(50_000),
      });
      const data = (await res.json()) as { extraction?: BrandExtraction; error?: string };
      // The server's own words when pasted text is too short to read ("Paste a little more about the business…").
      if (pasted !== undefined && res.status === 400 && data.error) { setAutofillNote({ ok: false, text: data.error }); return; }
      if (!res.ok || !data.extraction) throw new Error("autofill");
      const found = data.extraction;
      const current = fieldsRef.current;
      // Only empty fields are filled; what the owner typed stays.
      const filled: SetupBusinessFields = {
        ...current,
        name: current.name.trim() ? current.name : found.name ?? "",
        vertical: current.vertical.trim() ? current.vertical : found.vertical ?? "",
        locations: current.locations.trim() ? current.locations : (found.locations ?? []).join("\n"),
        offer: current.offer.trim() ? current.offer : found.offers?.[0] ?? "",
        phone: current.phone.trim() ? current.phone : found.phone ?? "",
      };
      change(filled);
      setAutofillNote({ ok: true, text: pasted === undefined ? t("business.filledWebsite") : t("business.filledText") });
    } catch {
      setAutofillNote({ ok: false, text: pasted === undefined ? t("business.websiteFailed") : t("business.textFailed") });
    } finally {
      setAutofilling(false);
    }
  }

  return (
    <SetupSpine step={1} saved={saved} beforeLeave={beforeLeave} again={returning} words={words}
      primary={{ label: t("business.primary"), href: returning ? `${SETUP_STEPS[1].href}?again=1` : SETUP_STEPS[1].href }}>
      {offerLanguage && <div className="mb-3 flex justify-end"><CompactAppLanguage /></div>}
      {returning ? (
        <h2 className="text-xl font-semibold text-slate-950">{t("business.againTitle")}</h2>
      ) : (
        <>
          <h2 className="text-xl font-semibold text-slate-950">{t("business.title")}</h2>
          <p className="mt-1 text-sm text-slate-600">{t("business.helper")}</p>
        </>
      )}

      {(!returning || expanded) && <div className="mt-5 flex flex-col gap-2">
        <label htmlFor="setup-website" className="text-sm font-medium text-slate-900">{t(toWebsite ? "business.websiteRequired" : "business.website")}</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input id="setup-website" type="url" inputMode="url" placeholder="yourbusiness.com" value={fields.website ?? ""}
            ref={(node) => { inputRefs.current.website = node; }}
            aria-invalid={errors.website ? true : undefined} aria-describedby={errors.website ? "setup-website-error" : undefined}
            onChange={(event) => set("website", event.target.value)} className="h-11" />
          <Button type="button" variant="outline" className="h-11 shrink-0" onClick={() => void autofill()} disabled={autofilling}>
            {autofilling ? <Spinner /> : <Wand2 className="h-4 w-4" aria-hidden="true" />}
            {t("business.fillWebsite")}
          </Button>
        </div>
        {pasting ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="setup-pasted" className="text-sm font-medium text-slate-900">{t("business.pasteLabel")}</label>
            <Textarea id="setup-pasted" rows={4} maxLength={6000} value={pastedText} onChange={(event) => setPastedText(event.target.value)}
              placeholder={t("business.pastePlaceholder")} />
            <Button type="button" variant="outline" className="h-11 w-fit" onClick={() => void autofill(pastedText)} disabled={autofilling || !pastedText.trim()}>
              {autofilling ? <Spinner /> : <Wand2 className="h-4 w-4" aria-hidden="true" />}
              {t("business.fillText")}
            </Button>
          </div>
        ) : (
          <button type="button" onClick={() => setPasting(true)} className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-blue-700 underline underline-offset-4">
            {t("business.pasteToggle")}
          </button>
        )}
        {errors.website && <p id="setup-website-error" className="text-sm font-medium text-red-800">{t("business.errors.website")}</p>}
        {autofillNote && <Alert variant={autofillNote.ok ? "info" : "error"}>{autofillNote.text}</Alert>}
        {(offerWebsite || fields.destination === "website") && <DestinationPicker value={fields.destination ?? "whatsapp"} t={t} onChange={(destination) => {
          change({ ...fieldsRef.current, destination });
          // The other destination's rules no longer apply.
          setErrors((current) => ({ ...current, website: undefined, phone: undefined }));
        }} />}
      </div>}

      <div className="mt-6 flex flex-col gap-5">
        {SETUP_FIELDS.filter((key) => expanded || key === "offer").map((key) => {
          const forWebsite = toWebsite && key !== "name" && key !== "vertical";
          const text = { label: t(forWebsite && key === "phone" ? "business.fields.phone.optionalLabel" : `business.fields.${key}.label`),
            placeholder: key === "offer" && returning && lastOffer ? lastOffer : t(`business.fields.${key}.placeholder`),
            helper: HAS_HELPER[key] ? t(`business.fields.${key}.${forWebsite ? "websiteHelper" : "helper"}` as "business.fields.offer.helper") : undefined };
          const id = `setup-${key}`;
          const described = [text.helper && `${id}-helper`, errors[key] && `${id}-error`].filter(Boolean).join(" ") || undefined;
          const common = {
            id, value: fields[key], placeholder: text.placeholder,
            "aria-invalid": errors[key] ? true : undefined, "aria-describedby": described,
          };
          return (
            <div key={key} className="flex flex-col gap-1.5">
              <label htmlFor={id} className="text-sm font-medium text-slate-900">{text.label}</label>
              {key === "locations"
                ? <Textarea {...common} rows={2} ref={(node) => { inputRefs.current[key] = node; }}
                    onChange={(event) => set(key, event.target.value)} />
                : <Input {...common} ref={(node) => { inputRefs.current[key] = node; }} className="h-11"
                    type={key === "phone" ? "tel" : "text"} inputMode={key === "phone" ? "tel" : undefined}
                    autoComplete={key === "phone" ? "tel" : key === "name" ? "organization" : "off"}
                    onChange={(event) => set(key, event.target.value)} />}
              {text.helper && <p id={`${id}-helper`} className="text-xs text-slate-500">{text.helper}</p>}
              {errors[key] && <p id={`${id}-error`} className="text-sm font-medium text-red-800">{t(errorKey(key, fields.phone))}</p>}
            </div>
          );
        })}
      </div>

      {expanded && !returning && <div className="mt-5 flex flex-col gap-1.5">
        <label htmlFor="setup-country" className="text-sm font-medium text-slate-900">{t("business.country.label")}</label>
        <select id="setup-country" value={fields.country ?? "IN"} onChange={(event) => change({ ...fieldsRef.current, country: event.target.value as MarketCountry })}
          className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
          {MARKET_COUNTRIES.map((country) => <option key={country} value={country}>{t(`business.country.${country}`)}</option>)}
        </select>
      </div>}

      {expanded && <div className="mt-5 flex flex-col gap-1.5">
        <label htmlFor="setup-usp" className="text-sm font-medium text-slate-900">{t("business.proof.label")}</label>
        <Input id="setup-usp" value={fields.usp ?? ""}
          placeholder={t("business.proof.placeholder")} ref={(node) => { inputRefs.current.usp = node; }}
          aria-invalid={errors.usp ? true : undefined} aria-describedby={errors.usp ? "setup-usp-error" : undefined}
          onChange={(event) => set("usp", event.target.value)} />
        {proofChips.length > 0 && <div className="flex flex-wrap gap-2">
          {proofChips.map((key) => {
            const template = t(`business.proof.chips.${key}`);
            return <button key={key} type="button" className="min-h-11 max-w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-sm text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              onClick={() => {
                proofSelectionRef.current = template;
                set("usp", template);
              }}>{template}</button>;
          })}
        </div>}
        {errors.usp && <p id="setup-usp-error" className="text-sm font-medium text-red-800">
          {t("business.proof.fillBlanks")}
        </p>}
      </div>}

      {!expanded && (
        <p className="mt-4 text-sm text-slate-600">
          {t("business.sameAsLast", { summary: [fields.vertical, setupLocations(fields.locations).join(", "), toWebsite ? fields.website ?? "" : fields.phone].filter((part) => part.trim()).join(" · ") })}{" "}
          <button type="button" onClick={() => setExpanded(true)} className="inline-flex min-h-11 items-center font-medium text-blue-700 underline underline-offset-4">{t("business.change")}</button>
        </p>
      )}
      {/* #1681 (CPO #1669): the language the first 3 ads are written in, defaulting by what they sell. */}
      <div className="mt-6"><AdLanguageChips value={adLanguage ?? defaultAdLanguage(business?.languages, fields.vertical, business?.country)} onChange={setAdLanguage} label={t("business.adLanguage")} /></div>
      <p className="mt-4 text-sm text-slate-600">{t("business.included")}</p>
      <Link href="/brand?all=1" onClick={() => void saveNow().catch(() => undefined)} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-slate-700 underline underline-offset-4">
        {t("business.more")}
      </Link>
    </SetupSpine>
  );
}

/** #2646: where customers go: WhatsApp (preselected, as before) or the website above. */
function DestinationPicker({ value, onChange, t }: {
  value: BrandDestination; onChange: (value: BrandDestination) => void; t: ReturnType<typeof setupTranslator>;
}) {
  return (
    <fieldset className="mt-3 flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-slate-900">{t("business.destination.legend")}</legend>
      {(["whatsapp", "website"] as const).map((option) => (
        <label key={option} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-slate-300 px-3 py-2.5 has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-600">
          <input type="radio" name="setup-destination" value={option} checked={value === option} onChange={() => onChange(option)}
            aria-label={t(`business.destination.${option}`)} aria-describedby={`setup-destination-${option}-hint`} className="mt-1 h-4 w-4 accent-blue-600 focus-visible:outline-none" />
          <span className="flex flex-col">
            <span className="text-sm font-medium text-slate-900">{t(`business.destination.${option}`)}</span>
            <span id={`setup-destination-${option}-hint`} className="text-xs text-slate-600">{t(`business.destination.${option}Hint`)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
