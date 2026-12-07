"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { Label } from "@/components/ui/input";
import { InfoHint } from "@/components/ui/info-hint";
import { AGE_BOUNDS, describeAudience, normalizeAgeRange } from "@/lib/campaign/targeting";
import { cn } from "@/lib/utils";
import type { GeoPick, TargetingValue } from "@/lib/campaign/editor-targeting";
import { LocationPicker } from "@/components/location-picker";
import { campaignsTranslator, type Words } from "@/i18n/words";
import { radiusDisplay } from "@/lib/distance";
export { LocationPicker } from "@/components/location-picker";
export { defaultTargeting, type GeoPick, type TargetingValue } from "@/lib/campaign/editor-targeting";

type T = ReturnType<typeof campaignsTranslator>;

function ModeToggle({
  mode,
  onChange,
  manualId,
  t,
}: {
  mode: "ai" | "manual";
  onChange: (m: "ai" | "manual") => void;
  manualId?: string;
  t: T;
}) {
  return (
    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-sm">
      <button
        type="button"
        aria-pressed={mode === "ai"}
        onClick={() => onChange("ai")}
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-3 py-1 font-medium transition-colors max-sm:min-h-11",
          mode === "ai"
            ? "bg-white text-blue-700 shadow-sm"
            : "text-slate-500 hover:text-slate-700",
        )}
      >
        <Sparkles className="h-3.5 w-3.5" />
        {t("targeting.decide")}
      </button>
      <button
        id={manualId}
        type="button"
        aria-pressed={mode === "manual"}
        onClick={() => onChange("manual")}
        className={cn(
          "rounded-md px-3 py-1 font-medium transition-colors max-sm:min-h-11",
          mode === "manual"
            ? "bg-white text-slate-900 shadow-sm"
            : "text-slate-500 hover:text-slate-700",
        )}
      >
        {t("targeting.chooseMyself")}
      </button>
    </div>
  );
}

/**
 * Friendly audience targeting for a campaign: pick where ads show (and where
 * they don't), how wide around each city, and the age range — or let AdBrain
 * decide any of it. Reports the full value up via onChange.
 */
export function TargetingControls({
  value,
  onChange,
  brandAreas,
  plannedAreas = [],
  plannedExclusions = [],
  onDecide,
  areaFields,
  words,
  country,
}: {
  value: TargetingValue;
  onChange: (v: TargetingValue) => void;
  brandAreas: string[];
  plannedAreas?: string[];
  plannedExclusions?: string[];
  onDecide?: (field: "location" | "age") => void;
  /** Typed place lists, shown only under "Choose myself" so location is asked once (#305). */
  areaFields?: React.ReactNode;
  /** #1438: the audience step's words in the owner's language; English without. */
  words?: Words<"campaigns">;
  /** #3510: the business's country, so a US owner reads the radius in miles. */
  country?: string | null;
}) {
  const t = campaignsTranslator(words);
  const set = (patch: Partial<TargetingValue>) => onChange({ ...value, ...patch });

  // Ignore unparseable input so a cleared box can't put NaN in the field.
  const setAge = (key: "ageMin" | "ageMax", raw: string) => {
    const n = Number(raw);
    if (Number.isFinite(n)) set({ [key]: n } as Partial<TargetingValue>);
  };

  // Apply the same rule the server does, so the preview matches the campaign.
  const settleAges = () => {
    const settled = normalizeAgeRange(value.ageMin, value.ageMax);
    if (settled.min !== value.ageMin || settled.max !== value.ageMax) {
      set({ ageMin: settled.min, ageMax: settled.max });
    }
  };

  const hasCities = [...value.included, ...value.excluded].some((place) => place.type === "city");
  const cityScope = value.cityScope ?? "radius";
  const scopeId = React.useId();
  const areaNames = [...(value.locationMode === "manual" ? value.included.map((item) => item.name) : plannedAreas.length ? [] : brandAreas), ...plannedAreas];
  const areaLabel = areaNames.length ? areaNames.join(", ") : t("targeting.areaPending");

  const audience = describeAudience({
    areaLabel,
    excluded: value.excluded.map((e) => ({
      key: e.key,
      name: e.name,
      type: e.type,
    })),
    ageMode: value.ageMode,
    ageMin: value.ageMin,
    ageMax: value.ageMax,
  }, words);

  return (
    <div className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
      {/* Location */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="flex items-center gap-1.5">
            {t("targeting.where")}
            <InfoHint>{t("targeting.whereHint")}</InfoHint>
          </Label>
          <ModeToggle
            manualId="location-mode"
            t={t}
            mode={value.locationMode}
            onChange={(mode) => mode === "ai" && onDecide ? onDecide("location") : set({ locationMode: mode })}
          />
        </div>

        {value.locationMode === "ai" ? (
          <p className="rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 text-sm text-blue-800">
            {plannedAreas.length ? (
              <>{t("targeting.savedAreas")} <span className="font-medium">{plannedAreas.join(", ")}</span>{plannedExclusions.length ? <>{t("targeting.excludingList")} <span className="font-medium">{plannedExclusions.join(", ")}</span></> : null}{t("targeting.stop")}</>
            ) : brandAreas.length ? (
              <>
                {t("targeting.brandAreas")}{" "}
                <span className="font-medium">{brandAreas.join(", ")}</span>{plannedExclusions.length ? <>{t("targeting.excludingList")} <span className="font-medium">{plannedExclusions.join(", ")}</span></> : null}{t("targeting.stop")}
              </>
            ) : (
              t("targeting.noAreas")
            )}
          </p>
        ) : (
          <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label className="flex items-center gap-1.5 text-xs text-slate-600">
                {t("targeting.showIn")}
                <InfoHint>{t("targeting.showInHint")}</InfoHint>
              </Label>
              <LocationPicker
                value={value.included}
                onChange={(included) => set({ included })}
                placeholder={t("targeting.showInPlaceholder")}
                tone="include"
                words={words}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="flex items-center gap-1.5 text-xs text-slate-600">
                {t("targeting.dontShowIn")}
                <InfoHint>{t("targeting.dontShowInHint")}</InfoHint>
              </Label>
              <LocationPicker
                value={value.excluded}
                onChange={(excluded) => set({ excluded })}
                placeholder={t("targeting.dontShowInPlaceholder")}
                tone="exclude"
                words={words}
              />
            </div>
          </div>
          {areaFields && <div className="grid gap-3 sm:grid-cols-2">{areaFields}</div>}
          </>
        )}

        {(value.locationMode === "ai" || hasCities || plannedAreas.length > 0 || plannedExclusions.length > 0) && (
          <fieldset className="min-w-0">
            <legend className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              {t("targeting.cityCoverage")}
              <InfoHint>{t("targeting.cityCoverageHint")}</InfoHint>
            </legend>
            <div className="grid w-full grid-cols-2 rounded-md border border-slate-200 bg-slate-100 p-0.5 sm:max-w-80">
              {([ ["city_only", t("targeting.cityOnly")], ["radius", t("targeting.cityRadius")] ] as const).map(([scope, label]) => (
                <label key={scope} className="relative min-w-0 cursor-pointer">
                  <input type="radio" name={scopeId} value={scope} checked={cityScope === scope}
                    onChange={() => set({ cityScope: scope })} className="peer sr-only" />
                  <span title={t(scope === "city_only" ? "targeting.cityOnlyTitle" : "targeting.cityRadiusTitle")}
                    className="flex min-h-10 items-center justify-center rounded px-2 py-1 text-center text-sm font-medium text-slate-600 max-sm:min-h-11 peer-checked:bg-white peer-checked:text-blue-700 peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-blue-600">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {cityScope === "radius" && (hasCities || plannedAreas.length > 0 || plannedExclusions.length > 0 || value.locationMode === "ai") && (
          <div className="flex flex-col gap-1.5">
            <Label className="flex items-center gap-1.5 text-xs text-slate-600">
              {t("targeting.radius", radiusDisplay(value.radiusKm, country, (unit) => t(`distance.${unit}`)))}
              <InfoHint>{t("targeting.radiusHint")}</InfoHint>
            </Label>
            <input
              type="range"
              id="city-radius"
              aria-label={t("targeting.radiusLabel")}
              min={17}
              max={80}
              step={1}
              value={value.radiusKm}
              onChange={(e) => set({ radiusKm: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
        )}
      </div>

      {/* Age */}
      <div className="flex flex-col gap-3 border-t border-slate-200 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="flex items-center gap-1.5">
            {t("targeting.ageRange")}
            <InfoHint>{t("targeting.ageHint")}</InfoHint>
          </Label>
          <ModeToggle
            manualId="age-mode"
            t={t}
            mode={value.ageMode}
            onChange={(mode) => mode === "ai" && onDecide ? onDecide("age") : set({ ageMode: mode })}
          />
        </div>
        {value.ageMode === "manual" && (
          <div className="flex items-center gap-3 text-sm">
            <input
              type="number"
              min={AGE_BOUNDS.min}
              max={AGE_BOUNDS.max}
              id="age-min"
              aria-label={t("targeting.minAge")}
              value={value.ageMin}
              // Settle on blur, not per keystroke, so typing "3" toward "30"
              // isn't fought by the clamp.
              onChange={(e) => setAge("ageMin", e.target.value)}
              onBlur={() => settleAges()}
              className="h-10 w-20 rounded-lg border border-slate-300 bg-white px-3 text-center text-sm outline-none"
            />
            <span className="text-slate-400">{t("targeting.ageTo")}</span>
            <input
              type="number"
              min={AGE_BOUNDS.min}
              max={AGE_BOUNDS.max}
              aria-label={t("targeting.maxAge")}
              value={value.ageMax}
              onChange={(e) => setAge("ageMax", e.target.value)}
              onBlur={() => settleAges()}
              className="h-10 w-20 rounded-lg border border-slate-300 bg-white px-3 text-center text-sm outline-none"
            />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-200 pt-4">
        <Label htmlFor="audience-gender">{t("targeting.gender")}</Label>
        <select
          id="audience-gender"
          value={value.gender ?? "all"}
          onChange={(event) => set({ gender: event.target.value as TargetingValue["gender"] })}
          className="h-11 w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none sm:max-w-64"
        >
          <option value="all">{t("targeting.allGenders")}</option>
          <option value="men">{t("targeting.men")}</option>
          <option value="women">{t("targeting.women")}</option>
        </select>
      </div>

      {/* Live summary */}
      <div className="rounded-lg bg-white px-3 py-2.5 text-sm text-slate-600 ring-1 ring-slate-200">
        <span className="font-medium text-slate-800">{t("targeting.whoSees")}</span>{" "}
        {audience}
        {" "}{t(value.gender === "men" ? "targeting.summaryMen" : value.gender === "women" ? "targeting.summaryWomen" : "targeting.summaryAll")}
        {plannedExclusions.length > 0 && <> {t("targeting.summaryExcluding", { places: plannedExclusions.join(", ") })}</>}
        {/* #334: Advantage+ audience is on, so age, gender and interests are suggestions to Meta. */}
        <p className="mt-1 text-xs text-slate-500">{t("launchReview.audienceNote")}</p>
      </div>
    </div>
  );
}
