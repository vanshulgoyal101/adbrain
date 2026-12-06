"use client";

import { useSyncExternalStore } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  COUNTRIES,
  flagEmoji,
  formatPhone,
  getCountry,
  parsePhone,
} from "@/lib/brand/countries";
import { useNoticeGroup, useNoticesLocale } from "@/i18n/notices";

const subscribeNever = () => () => {};

/**
 * Phone entry with a country selector. The rest of the app stores a single
 * string (it's printed on the poster), so the parts are parsed out of that
 * value on render and recombined on change — no schema change.
 */
export function PhoneField({
  name,
  value,
  onChange,
  invalid,
}: {
  name: string;
  value: string;
  onChange: (next: string) => void;
  invalid?: boolean;
}) {
  const tx = useNoticeGroup("brandTexts");
  const locale = useNoticesLocale();
  // Intl country names differ between the server's and the browser's ICU data; the first render uses the
  // fixed list names so hydration matches, and the browser's own names take over once mounted.
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  const countryName = (code: string, fallback: string) => {
    if (!mounted) return fallback;
    try {
      return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const { countryCode, national } = parsePhone(value);
  const country = getCountry(countryCode);

  return (
    <div className="flex items-center gap-2">
      <input type="hidden" name={name} value={value} />

      <div className="relative shrink-0">
        <select
          aria-label={tx("countryCode")}
          value={country.code}
          onChange={(e) => onChange(formatPhone(e.target.value, national))}
          // The closed control shows only the flag + code (below); the native
          // text is hidden so a long country name can't spill out of it.
          className="h-10 w-[6.75rem] appearance-none rounded-lg border border-slate-300 bg-white pl-9 pr-6 text-sm text-transparent outline-none"
        >
          {COUNTRIES.map((c) => (
            // Name first so the browser's type-ahead still finds a country.
            <option key={c.code} value={c.code} className="text-slate-900">
              {countryName(c.code, c.name)} (+{c.dial})
            </option>
          ))}
        </select>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1.5 pl-2.5 text-sm text-slate-900"
        >
          <span className="text-base leading-none">{flagEmoji(country.code)}</span>
          +{country.dial}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
      </div>

      <Input
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        value={national}
        onChange={(e) => onChange(formatPhone(country.code, e.target.value))}
        placeholder="98765 43210"
        aria-invalid={invalid || undefined}
      />
    </div>
  );
}
