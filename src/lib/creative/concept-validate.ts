import { contactChannel, whatsappContactLabel } from "@/lib/creative/design";
import { quotedAsk } from "@/lib/campaign/whatsapp-greeting";
import { bannedClaimsForVertical, capitalWords, scanAdCopy } from "@/lib/creative/slopScan";
import { policyFindings } from "@/lib/creative/policy-rules";
import { emptyScene } from "@/lib/creative/visual-rules";
import { plainDigits, rateDropIssues, spelledAmountIndex } from "./currency";
import { NEGATION, OFFER_TERMS_SOURCE, SUBSIDY_WORD, affirmedCitation, citationFor, citesTerm, claimClass, claimedTerms, sameOffer, workClaims } from "./concept-claims";
import { creativeConceptSchema, type ConceptInput, type CreativeConcept } from "./concept-schema";
import { contactsInCopy } from "./contact-in-copy";
import { repeatIssues } from "./sibling-repeats";
import { fitHeadline } from "./fit-headline";
import { FOLD_CHARACTERS, isRecord, normalizeDraft } from "./concept-normalize";

const foldQuote = (text: string) => text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[।॥。｡．]/gu, ".");

// A quote differing from a fact only in case, curly quotes or full-stop mark (#2541: 。 for ।) is stored as the fact.
function verbatimQuote(quote: string, sources: string[]): string | null {
  if (sources.some((source) => source.includes(quote))) return quote;
  // #713: Haiku prefixed "the" to the owner's "…or cost of the solar installation…" and the ad was lost
  // after two tries. Without the added article, store the source's own words.
  const unprefixed = /^(?:the|a|an)\s+(\S.*)$/i.exec(quote)?.[1];
  if (unprefixed && unprefixed.length >= 20) {
    const found = verbatimQuote(unprefixed, sources);
    if (found) return found;
  }
  const folded = foldQuote(quote);
  if (folded.length !== quote.length) return null;
  for (const source of sources) {
    const foldedSource = foldQuote(source);
    const index = foldedSource.indexOf(folded);
    if (index >= 0 && foldedSource.length === source.length) return source.slice(index, index + quote.length);
  }
  return null;
}

const valueAt = (root: unknown, path: PropertyKey[]) => path.reduce<unknown>((node, key) =>
  (isRecord(node) || Array.isArray(node) ? (node as Record<PropertyKey, unknown>)[key] : undefined), root);

export function validateConcept(
  value: unknown,
  input: ConceptInput,
  /** #2444: the full texts a length-only failure had cut, put back so every check reads all of them. */
  uncut: [PropertyKey[], string][] = [],
):
  | { success: true; concept: CreativeConcept }
  | { success: false; issues: string[]; claims?: string[] } {
  const draft = normalizeDraft(value, creativeConceptSchema.shape);
  const parsed = creativeConceptSchema.safeParse(draft);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => {
      const path = issue.path.join(".");
      const field = path.replace(/\.\d+/g, ".*") || "root";
      // The repair is told how long the text is, so it knows how much to cut (#281).
      const text = valueAt(draft, issue.path);
      const length = (issue.code === "too_big" || issue.code === "too_small") && typeof text === "string" ? `; it is ${text.trim().length} characters`
        : issue.code === "invalid_value" && typeof text === "string" ? `; it is "${text.slice(0, 40)}"` : "";
      return `schema:${field}:${issue.code}: ${path}: ${issue.message}${length}`;
    });
    // #2444 (QA): a too-long text hid the claim checks, so a draft with an invented offer went back for a targeted
    // repair. A copy cut to the limits gives the concept's shape; the checks then read the full texts.
    if (uncut.length || !parsed.error.issues.every((issue) => issue.code === "too_big" && typeof valueAt(draft, issue.path) === "string")) {
      return { success: false, issues };
    }
    const cut = structuredClone(draft);
    for (const { path, maximum } of parsed.error.issues as { path: PropertyKey[]; maximum?: number | bigint }[]) {
      const parent = valueAt(cut, path.slice(0, -1)) as Record<PropertyKey, string>;
      uncut.push([path, parent[path.at(-1)!]]);
      parent[path.at(-1)!] = parent[path.at(-1)!].trim().slice(0, Number(maximum));
    }
    const checked = validateConcept(cut, input, uncut);
    // #2541: a headline over only by a trailing call to action passed every check in full, so it loses the tail, not
    // the ad. Its fit is checked again; QA (#2567): the fit's tail patterns are quadratic on long blank runs.
    const long = issues.length === 1 && parsed.error.issues[0].path.join(".") === "headline" && String(valueAt(draft, ["headline"]));
    const headline = long && long.length <= 160 ? fitHeadline(long) : null;
    if (checked.success) return headline ? validateConcept({ ...(draft as object), headline }, input) : { success: false, issues };
    return { success: false, issues: [...issues, ...checked.issues.filter((issue) => !issue.startsWith("schema:"))], ...(checked.claims ? { claims: checked.claims } : {}) };
  }
  const data = uncut.length ? structuredClone(parsed.data) : parsed.data;
  for (const [path, text] of uncut) (valueAt(data, path.slice(0, -1)) as Record<PropertyKey, string>)[path.at(-1)!] = text;
  const sources = [
    input.brand.name,
    input.brand.description,
    input.brand.target_audience,
    ...(input.brand.usps ?? []),
    ...(input.brand.offers ?? []),
    ...(input.brand.locations ?? []),
    input.instructions ?? "",
    ...(input.sourceFacts ?? []),
  ].filter((value): value is string => typeof value === "string");
  const quotes = data.sourceQuotes.map((quote) => ({ quote, verbatim: verbatimQuote(quote, sources) }));
  const verbatimQuotes = quotes.flatMap(({ verbatim }) => (verbatim === null ? [] : [verbatim]));
  // #713: a stray quote beside verbatim ones is dropped, not repaired; claims are still checked against the rest.
  const quoteIssues = verbatimQuotes.length
    ? []
    : quotes.map(({ quote }) => `sourceQuotes: quote not present in supplied facts: ${quote}`);
  const concept = {
    ...data,
    sourceQuotes: verbatimQuotes.length ? verbatimQuotes : data.sourceQuotes,
  };
  const allowedCaps = capitalWords(sources.join(" "));
  const issues = scanAdCopy([concept.headline, concept.primary_text, concept.supportingText].filter(Boolean).join(" "), {
    maxWords: 85, bannedClaims: bannedClaimsForVertical(input.brand.vertical), allowedCaps,
  }).map((finding) => `${finding.rule}: ${finding.detail}`);
  issues.push(...repeatIssues(concept, input.recentCopy ?? []));
  issues.push(...scanAdCopy(concept.description, {
    bannedClaims: bannedClaimsForVertical(input.brand.vertical),
    allowedCaps,
  }).map((finding) => `${finding.rule}: ${finding.detail}`));
  issues.push(...quoteIssues);
  // #738: Meta rejects these in health and other sensitive ads; repair once like any other rule.
  issues.push(...policyFindings(
    [concept.headline, concept.primary_text, concept.supportingText, concept.description].filter(Boolean).join("\n"),
    { vertical: input.brand.vertical, facts: sources },
  ).map((finding) => `${finding.rule}: "${finding.detail}"; ${finding.fix}`));
  // #1617: the generated picture isn't the business's own work; the first ad may use the owner's photo.
  if (!input.ownerPhoto) {
    for (const claim of workClaims([concept.headline, concept.primary_text, concept.supportingText, concept.description].filter(Boolean).join("\n"))) {
      issues.push(`work-claim: "${claim}" says the picture is the business's own work, but the picture is generated; say what the business offers instead`);
    }
  }
  // #1822: no link or phone number the brand didn't give as its own; the ad's button already reaches the business.
  for (const contact of contactsInCopy([concept.headline, concept.primary_text, concept.supportingText, concept.description].filter(Boolean).join("\n"),
    { website: input.brand.website, phone: input.brand.phone })) {
    issues.push(`contact-in-copy: "${contact.slice(0, 60)}" is a link or phone number the brand didn't give as its own; remove it (the ad's button already reaches the business)`);
  }
  const empty = emptyScene(concept.visual.direction);
  if (empty) {
    issues.push(`no-subject: visual.direction shows an "${empty}" scene; give the image a clear subject (the people the business serves, its team at work, or its product), not an empty space`);
  }
  const firstLine = concept.primary_text.split("\n", 1)[0].trim();
  if (firstLine.length > FOLD_CHARACTERS) {
    issues.push(`hook-length: the first line of primary_text is ${firstLine.length} characters; keep the hook and offer within ${FOLD_CHARACTERS} and move the rest to short lines after \n`);
  }
  const cites = citesTerm;
  const negation = NEGATION;
  const visualClaims = concept.visual.direction
    .split(/(?:[.!?;](?=\s|$)\s*|\s+\bbut\b\s+)/i)
    .filter((clause) => !/^(?:avoid|do not|don't|omit|exclude|never (?:show|include|add|render|depict|use))\b/i.test(clause.trim()))
    .join(" ")
    // Layout notes, not offers (#202): "55% of the frame height", "45% opacity", "kept free of detail".
    .replace(/\d+(?:\.\d+)?\s*%\s*(?:of\s+(?:the\s+)?(?:\w+\s+)?(?:frame|image|canvas|height|width|area|composition|layout|space|screen)|opacity|transparen\w*)/gi, "")
    .replace(/\bfree\s+(?:of|from)\b|\b[a-z]+-free\b/gi, "");
  const output = plainDigits([
    concept.headline,
    concept.primary_text,
    concept.description,
    concept.supportingText,
    concept.rationale,
    visualClaims,
  ].join(" ").normalize("NFC"));
  const affirms = (text: string, term: string) => cites(text, term) && affirmedCitation(text, term, negation);
  // #1676: a subsidy line stands when any Brand fact states it affirmatively (a registered vendor), quoted or not.
  const supported = (term: string) => concept.sourceQuotes.some((quote) => affirms(quote.normalize("NFC"), term))
    || (SUBSIDY_WORD.test(term) && sources.some((fact) => affirms(fact.normalize("NFC"), term)));
  // #281 (CTO): an offer the copy states without citing it is cited with the one supplied fact that
  // contains it. None or several matching facts leave it uncited; nothing is invented.
  const facts = [...new Set(sources.map((source) => source.normalize("NFC").trim()).filter(Boolean))];
  const claimed = claimedTerms(output);
  for (const term of new Set(claimed)) {
    if (supported(term)) continue;
    const matches = facts.filter((fact) => cites(fact, term));
    const quote = matches.length === 1 && sameOffer(output, term, matches[0]) ? citationFor(matches[0], term) : null;
    if (quote && concept.sourceQuotes.length < 8) concept.sourceQuotes.push(quote);
  }
  // #681/#687: why each claim was refused, for usage logs only (never the term or the copy).
  const claims = new Set<string>();
  for (const term of claimed) {
    if (!supported(term)) {
      issues.push(
        `unsupported-commercial-claim: ${term}; remove it or cite a supplied positive fact supporting it`,
      );
      const cited = concept.sourceQuotes.some((quote) => cites(quote.normalize("NFC"), term));
      claims.add(`claim:${claimClass(term)}:${cited ? "negated-quote" : "uncited"}`);
    }
  }
  issues.push(...rateDropIssues([concept.headline, concept.primary_text, concept.supportingText, concept.description].filter(Boolean).join("\n"), facts));
  const primaryText = plainDigits(concept.primary_text.normalize("NFC"));
  const offer = new RegExp(OFFER_TERMS_SOURCE, "iu").exec(primaryText);
  // "10,000 rupaye per kW" leading the first line is the same amount as "₹10,000/kW" (#418).
  const spelled = spelledAmountIndex(primaryText);
  if (offer && offer.index >= FOLD_CHARACTERS && !(spelled >= 0 && spelled < FOLD_CHARACTERS)) {
    issues.push(`offer-below-fold: "${offer[0]}" starts at character ${offer.index + 1}; mobile readers only see the first ${FOLD_CHARACTERS}, so move the offer into the first line`);
  }
  if (issues.length) return { success: false, issues, ...(claims.size ? { claims: [...claims] } : {}) };
  const pictureOffer = offerOnPicture(concept, input.brand.offers ?? []);
  // #1364: a WhatsApp business's button opens a chat, so a stored "Call Now" (previews, 'Button on picture') reads "Contact Us".
  const whatsappFirst = contactChannel(input.brand) === "whatsapp";
  const asked = { ...concept, primary_text: withWhatsAppAsk(concept, input), cta: whatsappFirst && concept.cta === "Call Now" ? "Contact Us" as const : concept.cta };
  return { success: true, concept: pictureOffer ? { ...asked, supportingText: pictureOffer } : asked };
}

const NAMES_WHATSAPP = /whats\s?app|व्हाट्सऐप|व्हाट्सएप|ਵਟਸਐਪ/i;

/**
 * #1147: a WhatsApp business's ad ends by asking for a WhatsApp message. When the model's last line doesn't
 * (Qwen on the free run, Oct 28: "Book a free survey by Nov 10."), the poster's own words are added as a
 * last line, in the ad's language. $0 and no repair; others' copy is unchanged.
 */
function withWhatsAppAsk(concept: CreativeConcept, input: ConceptInput): string {
  if (contactChannel(input.brand) !== "whatsapp") return concept.primary_text;
  const lines = concept.primary_text.split("\n").map((line) => line.trim()).filter(Boolean);
  if (NAMES_WHATSAPP.test(lines.at(-1) ?? "")) return concept.primary_text;
  const label = whatsappContactLabel([concept.headline, concept.primary_text], input.language);
  const line = `${label}${/[\u0900-\u097F\u0A00-\u0A7F]/u.test(label) ? "।" : "."}`;
  // #1364: a last line that quotes what to send (#1027's pre-typed message) stays last; the WhatsApp line goes before it.
  const parts = concept.primary_text.trimEnd().split("\n");
  const asked = quotedAsk(concept.primary_text)
    ? [...parts.slice(0, -1), line, parts.at(-1)!].join("\n")
    : `${concept.primary_text.trimEnd()}\n${line}`;
  return asked.length <= (creativeConceptSchema.shape.primary_text.maxLength ?? 900) ? asked : concept.primary_text;
}

/**
 * #418 rule 2 (Analyst, #941): the offer the copy states also goes on the picture. When neither the
 * headline nor the picture line carries it, the picture line becomes the owner's own offer fact, so
 * it costs no repair and invents nothing. Indic-script copy keeps its own line: an English fact on a
 * Hindi or Punjabi picture would mix scripts, and those replies already put the offer there.
 */
function offerOnPicture(concept: CreativeConcept, offers: string[]): string | null {
  const copy = plainDigits(concept.primary_text.normalize("NFC"));
  if (/[\u0900-\u0DFF]/u.test(copy)) return null;
  const shown = [concept.headline, concept.supportingText ?? ""].join("\n").normalize("NFC");
  const facts = [...new Set(offers.map((offer) => offer.normalize("NFC").trim()))];
  for (const term of claimedTerms(copy)) {
    if (citesTerm(shown, term)) return null;
    const matches = facts.filter((fact) => fact.length <= 64 && citesTerm(fact, term) && sameOffer(copy, term, fact));
    if (matches.length === 1) return matches[0];
  }
  return null;
}
