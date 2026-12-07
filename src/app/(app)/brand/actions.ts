"use server";

import { observeAction } from "@/lib/observability/logger";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { logEvent } from "@/lib/audit";
import { fieldList, fieldStr } from "@/lib/brand/fields";
import { BRAND_FACTS, type BrandFact } from "@/lib/brand/meter";
import { OFFER_AS_REQUEST_MESSAGE, offerReadsAsRequest } from "@/lib/brand/offer-text";
import { brandUsable } from "@/lib/brand/usable";
import { clipGraphemes, nfc } from "@/lib/text/graphemes";
import { SETUP_FIELDS, SETUP_FIELD_LIMITS, setupFieldErrors, setupFieldsFrom, setupLocations, type SetupBusinessFields } from "@/lib/brand/setup-fields";
import { normalizeWebsite, validateBrandFields } from "@/lib/brand/validation";
import { BRAND_LANGUAGE_NAME, CREATE_LANGUAGES } from "@/lib/languages";
import { SMOKE_FENCE_HEADER } from "@/lib/security/smoke-fence";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryBusiness } from "@/lib/supabase/queries";
import { isInternalUser } from "@/lib/internal-accounts";
import { readBrandTrackingStatus } from "@/services/brand-tracking";
import type { ReviewTracking } from "@/lib/campaign/website-tracking";
import type { BusinessInsert } from "@/lib/types";
import { isMarketCountry, marketFor } from "@/domain/market";

export type SaveState = { ok: boolean; error?: string };

export async function refreshBrandTracking(pixelId: string | null): Promise<ReviewTracking | null> {
  return observeAction("server.refreshBrandTracking", async () => {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !isInternalUser(user)) return null;

    const business = await getPrimaryBusiness();
    if (!business?.website?.trim()) return null;
    if (pixelId !== null && (typeof pixelId !== "string" || !/^\d+$/.test(pixelId))) return null;

    return readBrandTrackingStatus(business.id, pixelId ?? undefined);
  });
}

function str(fd: FormData, key: string): string | null {
  return fieldStr(fd.get(key));
}

/** One-per-line fields. Commas are legitimate content ("Austin, Texas"). */
function lines(fd: FormData, key: string): string[] {
  return fieldList(fd.get(key), /\n/);
}

export async function saveBusiness(
  _prev: SaveState,
  formData: FormData,
): Promise<SaveState> {
  return observeAction("server.saveBusiness", async () => {
    if ((await headers()).has(SMOKE_FENCE_HEADER)) {
      return { ok: false, error: "Business details are read-only during this smoke." };
    }
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not authenticated." };

    const name = str(formData, "name");
    if (!name) return { ok: false, error: "Business name is required." };

    const id = str(formData, "id");
    const payload: BusinessInsert = {
      owner_id: user.id,
      name,
      vertical: str(formData, "vertical") ?? undefined,
      website: str(formData, "website"),
      description: str(formData, "description"),
      brand_voice: str(formData, "brand_voice"),
      primary_color: str(formData, "primary_color"),
      secondary_color: str(formData, "secondary_color"),
      font: str(formData, "font"),
      target_audience: str(formData, "target_audience"),
      phone: str(formData, "phone"),
      email: str(formData, "email"),
      address: str(formData, "address"),
      languages: lines(formData, "languages"),
      locations: lines(formData, "locations"),
      usps: lines(formData, "usps"),
      offers: lines(formData, "offers"),
      logo_url: str(formData, "logo_url"),
    };

    // The browser's native validation is a convenience, not a guarantee.
    const issues = validateBrandFields(payload);
    if (issues.length) {
      return { ok: false, error: issues.map((i) => i.message).join(" ") };
    }
    // Stored as a full link, so Prepare and Meta can use it as typed (#470).
    payload.website = normalizeWebsite(payload.website);

    const query = id
      ? supabase.from("businesses").update(payload).eq("id", id).select("id, default_destination").single()
      : supabase.from("businesses").insert(payload).select("id, default_destination").single();

    const { data: saved, error } = await query;
    if (error) return { ok: false, error: error.message };
    if (!saved) return { ok: false, error: "We couldn't find your business details. Reload the page." };

    await logEvent({
      businessId: saved.id,
      action: id ? "business.update" : "business.create",
      entityType: "business",
      entityId: saved.id,
      // #2646: this form doesn't ask where customers go, so the saved choice decides.
      eventAttributes: { brandUsable: brandUsable({ ...payload, default_destination: saved.default_destination }) },
    });

    revalidatePath("/brand");
    revalidatePath("/dashboard");
    revalidatePath("/studio");
    return { ok: true };
  });
}

export type SetupSaveResult = { ok: true; id: string; usable: boolean } | { ok: false; error: string };

/** Columns `brandUsable` reads back after a save. */
const USABLE_COLUMNS = "id, name, vertical, phone, locations, offers, website, default_destination";

/**
 * #1269 (WS1 step 1): autosave of the five setup fields and optional selling point (#1966).
 * A blank name never overwrites a saved one (a new business needs one first); an unfinished phone or website isn't
 * written; the first offer and optional USP are replaced and any others kept. #2646: the destination and website
 * are written only when the step sends them, so an older open tab leaves them alone.
 */
export async function saveSetupBusiness(id: string | null, input: SetupBusinessFields): Promise<SetupSaveResult> {
  return observeAction("server.saveSetupBusiness", async () => {
    const fenced = (await headers()).has(SMOKE_FENCE_HEADER);
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not authenticated." };
    const fields = Object.fromEntries(SETUP_FIELDS.map((key) => [key, clipGraphemes(nfc(String(input?.[key] ?? "")), SETUP_FIELD_LIMITS[key])])) as SetupBusinessFields;
    const usp = String(input?.usp ?? "").trim();
    const uspError = setupFieldErrors({ ...fields, usp }).usp;
    if (uspError) return { ok: false, error: uspError };
    const name = fields.name.trim();
    // #3379: a typed phone that isn't usable fails the save visibly; it is never dropped.
    const phoneError = fields.phone.trim() ? setupFieldErrors({ ...fields, usp }).phone : undefined;
    if (phoneError) return { ok: false, error: phoneError };
    const phone = fields.phone.trim() || undefined;
    const destination = input?.destination === "website" || input?.destination === "whatsapp" ? input.destination : undefined;
    const typedWebsite = typeof input?.website === "string" ? clipGraphemes(nfc(input.website), SETUP_FIELD_LIMITS.website).trim() : undefined;
    // Blank clears it, a valid link is stored in full (#470), a half-typed one waits.
    const website = typedWebsite === undefined ? undefined : typedWebsite ? normalizeWebsite(typedWebsite) ?? undefined : null;
    const country = isMarketCountry(input?.country) ? input.country : undefined;
    const reach = { ...(country ? { country, timezone: marketFor(country).timezone } : {}), ...(destination ? { default_destination: destination } : {}), ...(website !== undefined ? { website } : {}) };
    const columns = USABLE_COLUMNS;
    const offer = fields.offer.trim();

    if (fenced) {
      if (!id) return { ok: false, error: "Business details are read-only during this smoke." };
      const { data: current, error } = await supabase.from("businesses").select(`${columns}, usps`).eq("id", id).single();
      if (error || !current) return { ok: false, error: "We couldn't find your business details. Reload the page." };
      const next = {
        name: name || current.name,
        vertical: fields.vertical.trim() || current.vertical,
        phone: phone !== undefined || !fields.phone.trim() ? phone ?? null : current.phone,
        locations: setupLocations(fields.locations),
        offers: offer ? [offer, ...(current.offers ?? []).slice(1)] : current.offers ?? [],
        usps: usp ? [usp, ...(current.usps ?? []).slice(1)] : current.usps ?? [],
        website: website !== undefined ? website : current.website,
        default_destination: destination ?? current.default_destination,
      };
      const unchanged = current.name === next.name
        && current.vertical === next.vertical
        && current.phone === next.phone
        && JSON.stringify(current.locations ?? []) === JSON.stringify(next.locations)
        && JSON.stringify(current.offers ?? []) === JSON.stringify(next.offers)
        && JSON.stringify(current.usps ?? []) === JSON.stringify(next.usps)
        && (current.website ?? null) === (next.website ?? null)
        && (current.default_destination ?? null) === (next.default_destination ?? null);
      if (!unchanged) return { ok: false, error: "Business details are read-only during this smoke." };
      return { ok: true, id: current.id, usable: brandUsable({ ...current, vertical: setupFieldsFrom(current).vertical }) };
    }

    if (!id) {
      if (!name) return { ok: false, error: "Add your business name." };
      const { data, error } = await supabase.from("businesses").insert({
        owner_id: user.id, name, vertical: fields.vertical.trim() || undefined, phone: phone ?? null,
        locations: setupLocations(fields.locations), offers: offer ? [offer] : [],
        ...(usp ? { usps: [usp] } : {}), ...reach,
      }).select(columns).single();
      if (error || !data) {
        // #1657: the owner sees plain words; the database's own message goes to the logs only.
        console.error("[business.create]", error?.message ?? "no row");
        return { ok: false, error: "Your business details weren't saved. Check your connection and try again." };
      }
      return finish(data, "business.create");
    }

    // #1401: a blank box (mid-retype) never touches saved offers; a typed one replaces only the first.
    let offers: string[] | undefined;
    let usps: string[] | undefined;
    if (offer || usp) {
      const { data: current, error: readError } = await supabase.from("businesses").select("offers, usps").eq("id", id).single();
      if (readError || !current) return { ok: false, error: "We couldn't find your business details. Reload the page." };
      if (offer) offers = [offer, ...(current.offers ?? []).slice(1)];
      if (usp) usps = [usp, ...(current.usps ?? []).slice(1)];
    }
    const { data, error } = await supabase.from("businesses").update({
      ...(name ? { name } : {}),
      ...(fields.vertical.trim() ? { vertical: fields.vertical.trim() } : {}),
      ...(phone !== undefined || !fields.phone.trim() ? { phone: phone ?? null } : {}),
      locations: setupLocations(fields.locations),
      ...(offers ? { offers } : {}),
      ...(usps ? { usps } : {}),
      ...reach,
    }).eq("id", id).select(columns).single();
    if (error || !data) {
      console.error("[business.update]", error?.message ?? "no row");
      return { ok: false, error: error ? "Your business details weren't saved. Check your connection and try again." : "We couldn't find your business details. Reload the page." };
    }
    return finish(data, "business.update");
  });

  async function finish(row: { id: string; name: string; vertical: string | null; phone: string | null; locations: string[] | null; offers: string[] | null;
    website?: string | null; default_destination?: string | null },
    action: "business.create" | "business.update"): Promise<SetupSaveResult> {
    const usable = brandUsable({ ...row, vertical: setupFieldsFrom(row).vertical });
    await logEvent({ businessId: row.id, action, entityType: "business", entityId: row.id, eventAttributes: { brandUsable: usable } });
    revalidatePath("/brand");
    revalidatePath("/dashboard");
    return { ok: true, id: row.id, usable };
  }
}

/** #2032: Home's Brand meter saves one fact to its existing column; the owner's own session and RLS scope the write. */
export async function saveBrandFact(id: string, fact: BrandFact, input: string): Promise<SaveState> {
  return observeAction("server.saveBrandFact", async () => {
    if ((await headers()).has(SMOKE_FENCE_HEADER)) {
      return { ok: false, error: "Business details are read-only during this smoke." };
    }
    const value = String(input ?? "").trim().slice(0, 200);
    if (!(BRAND_FACTS as readonly string[]).includes(fact)) return { ok: false, error: "That can't be saved here." };
    if (!value) return { ok: false, error: "Type something first." };
    if (/[{}]/.test(value)) return { ok: false, error: "Fill in each blank, using only what is true for your business." };
    if (fact === "offer" && offerReadsAsRequest(value)) return { ok: false, error: OFFER_AS_REQUEST_MESSAGE };
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not authenticated." };

    let update: Partial<Pick<BusinessInsert, "offers" | "usps" | "target_audience">>;
    if (fact === "audience") update = { target_audience: value };
    else {
      const { data: current, error: readError } = await supabase.from("businesses").select("offers, usps").eq("id", id).single();
      if (readError || !current) return { ok: false, error: "We couldn't find your business details. Reload the page." };
      if (fact === "offer") update = { offers: [value, ...(current.offers ?? []).slice(1)] };
      else {
        const usps = (current.usps ?? []).filter((line: string) => line.trim());
        update = { usps: usps.includes(value) ? usps : [...usps, value] };
      }
    }
    const { data, error } = await supabase.from("businesses").update(update).eq("id", id)
      .select(USABLE_COLUMNS).single();
    if (error || !data) {
      console.error("[business.fact]", error?.message ?? "no row");
      return { ok: false, error: "Your business details weren't saved. Check your connection and try again." };
    }
    // #2231: an offer saved here can complete the Brand, so the scoreboard's Brand clock reads this save too.
    const usable = brandUsable({ ...data, vertical: setupFieldsFrom(data).vertical });
    await logEvent({ businessId: id, action: "business.update", entityType: "business", entityId: id, eventAttributes: { brandUsable: usable } });
    revalidatePath("/brand");
    revalidatePath("/dashboard");
    return { ok: true };
  });
}

/** #1681: the ad language picked before a first batch goes first in the Brand's languages, so later batches use it. */
export async function saveAdLanguage(id: string, language: string): Promise<{ ok: true } | { ok: false; error: string }> {
  return observeAction("server.saveAdLanguage", async () => {
    if ((await headers()).has(SMOKE_FENCE_HEADER)) {
      return { ok: false, error: "Business details are read-only during this smoke." };
    }
    const choice = CREATE_LANGUAGES.find((item) => item.id === language)?.id;
    if (!choice) return { ok: false, error: "Pick a language." };
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not authenticated." };
    const { data: current, error: readError } = await supabase.from("businesses").select("languages").eq("id", id).eq("owner_id", user.id).single();
    if (readError || !current) return { ok: false, error: "We couldn't find your business details. Reload the page." };
    const name = BRAND_LANGUAGE_NAME[choice];
    const rest = (current.languages ?? []).filter((item) => item.trim().toLowerCase() !== name.toLowerCase());
    const { error } = await supabase.from("businesses").update({ languages: [name, ...rest] }).eq("id", id).eq("owner_id", user.id);
    return error ? { ok: false, error: "Your language wasn't saved. Try again." } : { ok: true };
  });
}
