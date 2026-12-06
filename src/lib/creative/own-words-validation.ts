import { bannedTermKind, bannedTermsIn } from "@/lib/campaign/ad-policy";
import { uncitedCommercialTerms, type EditableCopy } from "@/lib/creative/concept";
import { ownerError } from "@/i18n/request-locale";
import { policyFindings, type PolicyFixKey } from "@/lib/creative/policy-rules";

const COPY_FIELDS = ["headline", "primary_text", "description"] as const;
type CopyField = (typeof COPY_FIELDS)[number];
const COPY_LABELS: Record<CopyField, string> = { headline: "Headline", primary_text: "Main text", description: "Description" };

const FIELD_KEYS = { headline: "ownWordsFieldHeadline", primary_text: "ownWordsFieldMain", description: "ownWordsFieldDescription" } as const;

/** Why a line was refused, so the owner can read it in their own language. */
export type OwnWordsRefusal =
  | { kind: "banned"; term: string; health: boolean }
  | { kind: "policy"; detail: string; fix: string; fixKey: PolicyFixKey }
  | { kind: "claim"; term: string };

export class OwnWordsCopyError extends Error {
  readonly code = "OWN_WORDS_COPY_REJECTED";
  constructor(readonly index: number, readonly field: CopyField, message: string, readonly refusal: OwnWordsRefusal) {
    super(`Ad ${index + 1}, ${COPY_LABELS[field]}: ${message}`);
  }

  /** The refusal in the owner's language (EN when no request or cookie). */
  async ownerMessage(): Promise<string> {
    const ad = String(this.index + 1);
    const field = await ownerError(FIELD_KEYS[this.field]);
    const r = this.refusal;
    if (r.kind === "banned") return ownerError(r.health ? "ownWordsBannedHealth" : "ownWordsBannedPromise", { ad, field, term: r.term });
    if (r.kind === "claim") return ownerError("ownWordsClaimNotInBrand", { ad, field, term: r.term });
    return ownerError("ownWordsPolicy", { ad, field, detail: r.detail, fix: await ownerError(r.fixKey) });
  }
}

export function ownWordsCopyError(
  items: readonly Pick<EditableCopy, CopyField>[],
  facts: (string | null | undefined)[],
  vertical: string | null | undefined,
): OwnWordsCopyError | null {
  const sources = facts.filter((fact): fact is string => typeof fact === "string" && fact.trim() !== "");
  for (const [index, item] of items.entries()) {
    for (const field of COPY_FIELDS) {
      const text = item[field];
      if (!text) continue;
      const term = bannedTermsIn(text, vertical)[0];
      if (term) {
        const kind = bannedTermKind(term, vertical);
        return new OwnWordsCopyError(index, field, `"${term}" is ${kind} Meta rejects. Reword it.`, { kind: "banned", term, health: kind === "a health promise" });
      }
      const policy = policyFindings(text, { vertical, facts: sources })[0];
      if (policy) {
        return new OwnWordsCopyError(index, field, `"${policy.detail}": Meta often rejects this. ${policy.fix[0].toUpperCase()}${policy.fix.slice(1)}.`, { kind: "policy", detail: policy.detail, fix: policy.fix, fixKey: policy.fixKey });
      }
      // Review's whole-word banned-claim rule above replaces Studio's older substring warning here.
      const claim = uncitedCommercialTerms({ headline: text, primary_text: "", description: "" }, sources.map((fact) => fact.normalize("NFC")))[0];
      if (claim) return new OwnWordsCopyError(index, field, `"${claim}" isn't in your Brand. Check it's true, or add it to your Brand's offers.`, { kind: "claim", term: claim });
    }
  }
  return null;
}
