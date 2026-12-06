"use server";

import { pictureSource } from "@/lib/creative/picture-source";
import { observeAction } from "@/lib/observability/logger";
import { ownerError } from "@/i18n/request-locale";
import type { OwnerErrorKey } from "@/i18n/locale";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { logEvent } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { getActiveInstructionsText } from "@/lib/supabase/queries";
import { copyClaimWarnings, editableCopySchema, type EditableCopy } from "@/lib/creative/concept";
import { brandFacts } from "@/lib/creative/brand-facts";
import { ownWordsCopyError } from "@/lib/creative/own-words-validation";
import { SMOKE_FENCE_HEADER } from "@/lib/security/smoke-fence";
import type { Creative } from "@/lib/types";

export type ActionResult = { ok: boolean; error?: string };

export type CopyEditResult = ActionResult & {
  /** Claims the Brand doesn't back up. Shown to the owner; never blocks the save. */
  warnings?: string[];
  liveNotice?: string;
  creative?: Pick<Creative, "headline" | "primary_text" | "cta" | "generation">;
};

const COPY_FIELD_KEYS: Record<string, OwnerErrorKey> = {
  headline: "studioFieldHeadline",
  primary_text: "studioFieldPrimaryText",
  description: "studioFieldDescription",
  cta: "studioFieldCta",
};

/** #3391: a database error is logged, never shown; the owner gets one plain line in his language. */
async function notSaved(scope: string, error: { message: string }): Promise<ActionResult> {
  console.error(`[${scope}]`, error.message);
  return { ok: false, error: await ownerError("studioNotSaved") };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Saves the owner's own wording (#280). No AI call; status is left as it was. */
export async function updateCreativeCopy(
  id: string,
  copy: EditableCopy,
): Promise<CopyEditResult> {
  return observeAction("server.updateCreativeCopy", async () => {
    if ((await headers()).has(SMOKE_FENCE_HEADER)) {
      return { ok: false, error: await ownerError("studioSmokeBlocked") };
    }

    const parsed = editableCopySchema.safeParse(copy);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = await ownerError(COPY_FIELD_KEYS[String(issue.path[0])] ?? "studioFieldGeneric");
      const max = issue.code === "too_big" ? Number(issue.maximum) : null;
      return {
        ok: false,
        error: issue.code === "too_small"
          ? await ownerError("pictureFieldEmpty", { field })
          : max !== null
            ? await ownerError("pictureFieldTooLong", { field, max })
            : await ownerError("pictureFieldInvalid", { field }),
      };
    }
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: await ownerError("signInRequired") };

    const { data: creative, error } = await supabase
      .from("creatives")
      .select("business_id, generation")
      .eq("id", id)
      .maybeSingle();
    if (error) return notSaved("studio.action", error);
    if (!creative) return { ok: false, error: await ownerError("adNotFound") };
    const { data: business } = await supabase
      .from("businesses")
      .select("name, vertical, description, target_audience, usps, offers, locations")
      .eq("id", creative.business_id)
      .maybeSingle();
    if (!business) return { ok: false, error: await ownerError("adNotFound") };

    const { headline, primary_text, description, cta } = parsed.data;
    const generation = isRecord(creative.generation) ? creative.generation : {};
    const concept = isRecord(generation.concept) ? generation.concept : {};
    const quotes = Array.isArray(concept.sourceQuotes)
      ? concept.sourceQuotes.filter((quote): quote is string => typeof quote === "string")
      : [];
    let instructions: string;
    if (generation.ownWords === true) {
      try {
        instructions = await getActiveInstructionsText(creative.business_id);
      } catch (error) {
        console.error("[creative.edit.instructions]", error);
        return { ok: false, error: await ownerError("ownWordsInstructionsUnavailable") };
      }
      const problem = ownWordsCopyError([parsed.data], brandFacts(business, instructions), business.vertical);
      if (problem) return { ok: false, error: await problem.ownerMessage() };
    } else {
      instructions = await getActiveInstructionsText(creative.business_id).catch(() => "");
    }
    const warnings = copyClaimWarnings(
      parsed.data,
      brandFacts(business, instructions, ...quotes),
      business.vertical,
      // #1617: an AI picture can't be called "our work"; the owner's own photo can (#1901: the tile badge's flag).
      { ownPicture: pictureSource(generation) === "yours" },
    );

    const nextGeneration = {
      ...generation,
      concept: { ...concept, headline, primary_text, description, cta },
      editedAt: new Date().toISOString(),
    };
    const { data: saved, error: saveError } = await supabase
      .from("creatives")
      .update({ headline, primary_text, cta, generation: nextGeneration })
      .eq("id", id)
      .select("headline, primary_text, cta, generation")
      .maybeSingle();
    if (saveError) return notSaved("studio.action", saveError);
    if (!saved) return { ok: false, error: await ownerError("adNotFound") };

    const { data: live } = await supabase
      .from("campaigns")
      .select("id")
      .eq("business_id", creative.business_id)
      .contains("creative_ids", [id])
      .not("meta_campaign_id", "is", null)
      .limit(1);

    await logEvent({
      businessId: creative.business_id,
      action: "creative.edit",
      entityType: "creative",
      entityId: id,
      details: { warnings: warnings.length },
    });
    revalidatePath("/studio");
    revalidatePath("/dashboard");
    revalidatePath("/campaigns");
    return {
      ok: true,
      warnings,
      creative: saved,
      ...(live?.length ? { liveNotice: "This ad is live on Meta; your edit applies to new campaigns." } : {}),
    };
  });
}

export async function setCreativeStatus(
  id: string,
  status: "draft" | "approved",
): Promise<ActionResult> {
  return observeAction("server.setCreativeStatus", async () => {
    const supabase = await createClient();
    if ((await headers()).has(SMOKE_FENCE_HEADER)) {
      // #3460: a fenced walk may confirm a status the owner's ad already has (no write); any change is refused.
      const { data: current } = await supabase.from("creatives").select("status").eq("id", id).maybeSingle();
      return current?.status === status ? { ok: true } : { ok: false, error: await ownerError("studioSmokeBlocked") };
    }

    if (status !== "draft" && status !== "approved") return { ok: false, error: await ownerError("studioStatusInvalid") };
    const { data: creative, error } = await supabase
      .from("creatives")
      .update({ status })
      .eq("id", id)
      .select("business_id")
      .maybeSingle();
    if (error) return notSaved("studio.action", error);
    if (!creative) return { ok: false, error: await ownerError("adNotFound") };
    if (creative) {
      await logEvent({
        businessId: creative.business_id,
        action: status === "approved" ? "creative.approve" : "creative.unapprove",
        entityType: "creative",
        entityId: id,
      });
    }
    revalidatePath("/studio");
    revalidatePath("/dashboard");
    revalidatePath("/campaigns");
    return { ok: true };
  });
}

export async function deleteCreative(id: string): Promise<ActionResult> {
  return observeAction("server.deleteCreative", async () => {
    if ((await headers()).has(SMOKE_FENCE_HEADER)) {
      return { ok: false, error: await ownerError("studioSmokeBlocked") };
    }

    const supabase = await createClient();
    const { data: creative, error } = await supabase
      .from("creatives")
      .delete()
      .select("business_id")
      .eq("id", id)
      .maybeSingle();
    if (error) return notSaved("studio.action", error);
    if (!creative) return { ok: false, error: await ownerError("adNotFound") };
    if (creative) {
      await logEvent({
        businessId: creative.business_id,
        action: "creative.delete",
        entityType: "creative",
        entityId: id,
      });
    }
    revalidatePath("/studio");
    revalidatePath("/dashboard");
    revalidatePath("/campaigns");
    return { ok: true };
  });
}
