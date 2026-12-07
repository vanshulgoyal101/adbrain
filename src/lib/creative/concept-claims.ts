import { affirmedInFact, negatedTerm } from "./claim-support";
import { plainDigits, spelledAmountIndex, spelledCurrency, spelledPriceAmounts } from "./currency";

// Hindi and Punjabi "free" and "guarantee" are the same claims as the English words (#290).
const FREE_WORD = /(?<![\p{L}\p{M}])(?:फ\u093C?्री|मुफ\u093C?्त|ਮੁਫ\u0A3C?ਤ|ਫ੍ਰੀ)(?![\p{L}\p{M}])|\bmuft\b/iu;
const GUARANTEE_WORD = /(?<![\p{L}\p{M}])(?:गारंटी|ਗਾਰੰਟੀ)(?![\p{L}\p{M}])/u;
/** A fact that negates ("no", "not", "नहीं", "बिना") doesn't back a claim. */
export const NEGATION = /\b(?:no|not|never|without|avoid)\b|(?<![\p{L}\p{M}])(?:नहीं|बिना|ਨਹੀਂ|ਬਿਨਾਂ)(?![\p{L}\p{M}])/iu;

// "text-free" is the visual the prompt asks for, not a free offer. Match on NFC text.
export const OFFER_TERMS_SOURCE =
  `(?<!\\btext-)\\bfree\\b|\\bno[- ]cost\\b|\\bguaranteed?\\b|\\d+(?:\\.\\d+)?\\s*%|[$\\u00a3\\u20ac\\u20b9]\\s*\\d+(?:[.,]\\d+)*|${FREE_WORD.source}|${GUARANTEE_WORD.source}`;
/**
 * #1676 (Analyst #1514): a PM Surya Ghar subsidy line needs a Brand fact (a registered vendor says so), like "free".
 * It's a claim, not an offer, so the above-the-fold offer rule ignores it.
 */
export const SUBSIDY_WORD = /\bsubsid(?:y|ies|ised|ized)\b|\bPM Surya Ghar\b|(?<![\p{L}\p{M}])(?:सब्सिडी|ਸਬਸਿਡੀ)(?![\p{L}\p{M}])/iu;
export const COMMERCIAL_TERMS = new RegExp(`${OFFER_TERMS_SOURCE}|${SUBSIDY_WORD.source}`, "giu");

/** The commercial terms text states, skipping negated ones. */
export function claimedTerms(text: string): string[] {
  const spelled = spelledPriceAmounts(text).filter(({ index, shown }) => !negatedTerm(text, index, shown)).map(({ term }) => term);
  return [...[...text.matchAll(COMMERCIAL_TERMS)].filter((match) => !negatedTerm(text, match.index, match[0])).map((match) => match[0]), ...spelled];
}

/** Whether text states an offer, a price or a percentage: things only a Brand fact may supply (#371). */
export function statesOffer(text: string): boolean {
  const value = plainDigits(text.normalize("NFC"));
  return new RegExp(COMMERCIAL_TERMS.source, "iu").test(value) || spelledAmountIndex(value) >= 0
    || /\b(?:offers?|discounts?|deals?|cashback|coupons?)\b/i.test(value);
}

// An amount must be cited whole: $49 is not supported by $490 or $49.99, nor 5% by 15%.
export function citesTerm(fact: string, term: string): boolean {
  const quote = plainDigits(fact);
  // "No-cost" is the same offer as "free" (#378).
  if (/^(?:free|no[- ]cost)$/i.test(term) || FREE_WORD.test(term)) return /free|no[- ]cost/i.test(quote) || FREE_WORD.test(quote);
  if (GUARANTEE_WORD.test(term)) return quote.toLowerCase().includes("guarantee") || GUARANTEE_WORD.test(quote);
  if (SUBSIDY_WORD.test(term)) return SUBSIDY_WORD.test(quote);
  if (!/\d/.test(term)) return quote.toLowerCase().includes(term.toLowerCase()) || (/^guarantee/i.test(term) && GUARANTEE_WORD.test(quote));
  const amount = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\d.,])${amount}(?![\\d]|[.,]\\d)`, "i").test(quote) || spelledCurrency(term, quote);
}

/**
 * #687: a quote supports a term when it states the term itself, not merely when it has no negation
 * anywhere ("$49 exam, no referral needed" supports $49; "$49 exam no longer offered" doesn't).
 * Forms found only by meaning (Hindi words, spelled amounts) keep the whole-quote negation check.
 */
export function affirmedCitation(fact: string, term: string, negation: RegExp): boolean {
  const quote = plainDigits(fact);
  const pattern = /^(?:free|no[- ]cost)$/i.test(term) ? /free|no[- ]cost/gi
    : /^guarantee/i.test(term) ? /guarantee/gi
      : SUBSIDY_WORD.test(term) ? new RegExp(SUBSIDY_WORD.source, "giu")
      : new RegExp(`(?<![\\d.,])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d]|[.,]\\d)`, "gi");
  const matches = [...quote.matchAll(pattern)];
  if (!matches.length) return !negation.test(quote);
  // #1676: "not a PM Surya Ghar subsidy vendor" negates the whole fact, so every subsidy mention must be affirmed.
  if (SUBSIDY_WORD.test(term)) return matches.every((match) => affirmedInFact(quote, match.index, match[0]));
  return matches.some((match) => affirmedInFact(quote, match.index, match[0]));
}

/** A verbatim quote of `fact` for `term`: the whole fact when it fits a quote, else its sentence that cites it. */
export function citationFor(fact: string, term: string): string | null {
  if (fact.length <= 500) return fact;
  return fact.split(/(?<=[.!?।])\s+|\n+/u).map((sentence) => sentence.trim())
    .find((sentence) => sentence.length <= 500 && citesTerm(sentence, term)) ?? null;
}

const OBJECT_STOPWORDS = new Set(["a", "an", "the", "and", "or", "of", "for", "to", "with", "your", "our", "on", "in", "at", "by", "is", "it", "all"]);
const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const stem = (word: string) => (word.length > 4 ? word.replace(/e?s$/, "") : word);

// Nukta and candrabindu spellings vary ("विज़िट"/"विजिट", "जाँच"/"जांच"); compare without them.
const indicKey = (word: string) => word.normalize("NFC").replace(/[\u093C\u0A3C]/g, "").replace(/\u0901/g, "\u0902");
/**
 * Offer words Hindi and Punjabi ads write as English loanwords or plain equivalents, so "फ्री साइट
 * सर्वे" is the supplied "Free site survey" (#378, #418). An exact list: an unlisted word never matches.
 */
const INDIC_OFFER_WORDS = new Map(Object.entries({
  "साइट": ["site"], "सर्वे": ["survey"], "सर्वेक्षण": ["survey"], "होम": ["home"], "घर": ["home"],
  "विजिट": ["visit"], "इंस्टॉलेशन": ["installation"], "इंस्टालेशन": ["installation"], "स्थापना": ["installation"],
  "कंसल्टेशन": ["consultation"], "परामर्श": ["consultation"], "सलाह": ["consultation", "advice"],
  "चेकअप": ["checkup", "check"], "जांच": ["check", "checkup"], "डेमो": ["demo"], "ट्रायल": ["trial"],
  "क्लास": ["class"], "कक्षा": ["class"], "सेशन": ["session"], "डिलीवरी": ["delivery"], "सर्विस": ["service"],
  "सेवा": ["service"], "कोटेशन": ["quote", "quotation"], "एस्टीमेट": ["estimate"], "इंस्पेक्शन": ["inspection"],
  "निरीक्षण": ["inspection"], "ऑडिट": ["audit"], "टेस्ट": ["test"], "काउंसलिंग": ["counselling", "counseling"],
  "ਸਾਈਟ": ["site"], "ਸਰਵੇ": ["survey"], "ਘਰ": ["home"], "ਵਿਜਿਟ": ["visit"], "ਇੰਸਟਾਲੇਸ਼ਨ": ["installation"],
  "ਸਲਾਹ": ["consultation", "advice"], "ਚੈਕਅਪ": ["checkup", "check"], "ਜਾਂਚ": ["check", "checkup"],
  "ਡੈਮੋ": ["demo"], "ਟ੍ਰਾਇਲ": ["trial"], "ਕਲਾਸ": ["class"],
}).map(([word, english]) => [indicKey(word), english]));
const offerWords = (word: string) => INDIC_OFFER_WORDS.get(indicKey(word)) ?? [word];

/**
 * Amounts and percentages are specific, so the token alone matches a fact. "Free", "no-cost" and
 * "guarantee" are not: the thing offered (the next words) must be in the fact too, so "FREE
 * consultation" is not cited by "Free 15-minute spine check".
 */
export function sameOffer(output: string, term: string, fact: string): boolean {
  if (/\d/.test(term)) return true;
  const factWords = new Set(words(fact).map(stem));
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const uses = [...output.matchAll(new RegExp(`(?<![\\p{L}\\p{M}-])${escaped}(?![\\p{L}\\p{M}])((?:[\\s,:-]+[\\p{L}\\p{M}\\p{N}]+){0,3})`, "giu"))];
  return uses.length > 0 && uses.every((use) => words(use[1]).filter((word) => !OBJECT_STOPWORDS.has(word)).slice(0, 2)
    .some((word) => offerWords(word).some((english) => factWords.has(stem(english)))));
}
/** A refused claim's class for logs (#613, #687), never the term itself. */
export function claimClass(term: string): string {
  if (/^(?:free|no[- ]cost)$/i.test(term)) return "free";
  if (/^guaranteed?$/i.test(term)) return "guarantee";
  if (SUBSIDY_WORD.test(term)) return "subsidy";
  return term.includes("%") ? "percent" : "currency";
}

/**
 * #1617 (CPO, #1501): first-person work claims ("our work", "kitchens we finished") say the picture shows the business's
 * own work. Under a generated picture that is misleading (Meta's deceptive-practices policy); the owner's photo may say it.
 */
const WORK_CLAIM = /(?<![\p{L}\p{M}])(?:our (?:work|projects?|installs?|installations?)|we (?:built|finished|completed|installed|designed))(?![\p{L}\p{M}])|हमारा काम|हमने बनाया/giu;

export function workClaims(text: string): string[] {
  return [...new Set((text.normalize("NFC").match(WORK_CLAIM) ?? []).map((claim) => claim.toLowerCase()))];
}

export const WORK_CLAIM_WARNING = "This picture wasn't taken by you. Say what you offer, not 'our work', or use your own photo.";

export function conceptValidationRules(issues: string[]): string[] {
  const allowedRules = new Set([
    "sourceQuotes", "unsupported-commercial-claim", "repeated-headline", "repeated-opening",
    "cliche", "em-dash-overuse", "exclamation-spam", "all-caps", "too-long", "banned-claim",
    "hook-length", "offer-below-fold", "price-unit", "personal-attribute", "unsupported-superlative", "exaggerated-result", "no-subject",
    "work-claim", "contact-in-copy",
  ]);
  return [...new Set(issues.map((issue) => {
    if (issue.startsWith("schema:")) return issue.slice(0, issue.indexOf(": "));
    const rule = issue.split(":", 1)[0];
    return allowedRules.has(rule) ? rule : issue.startsWith("Output must be valid JSON")
      ? "invalid-json" : issue.includes(":") ? "schema-or-other" : "other";
  }))];
}
