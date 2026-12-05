import { isNonAnswer } from "./interview-options";
import { affirmedInFact, negatedTerm } from "./claim-support";
import { spelledCurrency } from "./currency";
import type { InterviewAnswer, InterviewInput, InterviewResult } from "./interview-types";

export const MAX_INTERVIEW_ANSWERS = 3;

function normalized(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

export function interviewResultIssues(result: InterviewResult, answers: InterviewAnswer[]): string[] {
  if (result.ready) {
    const recommendations = result.recommendations ?? [];
    return new Set(recommendations.map((item) => normalized(item.label))).size !== recommendations.length ||
      new Set(recommendations.map((item) => normalized(item.prompt))).size !== recommendations.length
      ? ["Follow-up recommendations must have distinct labels and different creative hypotheses."] : [];
  }
  if (!result.question) return [];
  const question = result.question;
  const issues: string[] = [];
  if (answers.length >= MAX_INTERVIEW_ANSWERS) issues.push("Question budget exhausted. Return a brief using confirmed facts; omit unknown commercial terms.");
  const options = question.options?.map(normalized) ?? [];
  if (new Set(options).size !== options.length) issues.push("Options must be distinct, not spelling or punctuation variants.");
  for (const answer of answers) {
    if (isNonAnswer(answer.answer)) continue;
    const previousWords = new Set(normalized(answer.question).split(" "));
    const words = new Set(normalized(question.question).split(" "));
    const overlap = [...words].filter((word) => previousWords.has(word)).length;
    const similarity = overlap / Math.max(1, new Set([...words, ...previousWords]).size);
    if ((question.field && question.field === answer.field) || question.id === answer.questionId || similarity >= 0.7) {
      issues.push("This question repeats an answered decision. Respect the answer and choose a different missing fact or finish.");
    }
    const previousOptions = new Set(answer.options?.map(normalized));
    if (options.length >= 2 && options.filter((option) => previousOptions.has(option)).length / options.length >= 0.6) {
      issues.push("These recommendations recycle earlier options. Suggest distinct choices relevant to the latest answer or finish.");
    }
  }
  return [...new Set(issues)];
}

/**
 * Commercial terms ("free", "10%", "₹500", "guaranteed") the output states but no owner answer or Brand
 * fact supports. #613: an offer question's options are excluded: they are choices the owner must pick
 * explicitly (allowRandom and aiCanDecide are forced off), and a picked option is the owner's own answer.
 */
export function unsupportedTerms(result: InterviewResult, input: InterviewInput): string[] {
  const output = result.ready
    ? [result.brief, ...(result.recommendations ?? []).flatMap((item) => [item.label, item.prompt])].join("\n")
    : result.question?.field === "offer" ? "" : result.question?.options?.join("\n") ?? "";
  const sources = [
    input.goal,
    input.referenceBrief ?? "",
    ...(input.answers ?? []).map((answer) => answer.answer),
    input.brand.description ?? "",
    ...(input.brand.offers ?? []),
    ...(input.brand.usps ?? []),
  ];
  // #1415: an amount stops at its last digit ("$49." is $49), as in concept.ts.
  const terms = [...output.matchAll(/(?<![\p{L}-])free\b|\bno[- ]cost\b|\bguaranteed?\b|\d+(?:\.\d+)?\s*%|[$\u00a3\u20ac\u20b9]\s*\d+(?:[.,]\d+)*/giu)]
    .filter((match) => !negatedTerm(output, match.index, match[0]) && !wholeOfAFact(output, match.index + match[0].length, match[0], sources))
    .map((match) => match[0]);
  // "No-cost" is the same offer as "free" (#378).
  const free = (term: string) => /^(?:free|no[- ]cost)$/i.test(term);
  return [...new Set(terms)].filter((term) => !sources.some((source) => {
    // #613: only a negation of the term itself ("no free survey", "isn't free", "Free survey no longer
    // offered") withdraws support, not one about something else ("Free site survey, no obligation").
    const pattern = free(term) ? /free|no[- ]cost/gi : new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    return [...source.matchAll(pattern)].some((match) => affirmedInFact(source, match.index, match[0]))
      || (spelledCurrency(term, source) && !/\b(no|not|never|without|avoid)\b/i.test(source));
  }));
}

/**
 * #1415: "100% eggless" restates a Brand fact ("eggless cakes"), not a discount: a 100% is supported when
 * the word after it is affirmed in a fact. "100% refund" or "100% satisfaction" still need their own fact.
 */
function wholeOfAFact(output: string, end: number, term: string, sources: string[]): boolean {
  if (!/^100\s*%$/.test(term)) return false;
  const next = /^[\s-]*([\p{L}]{3,})/u.exec(output.slice(end))?.[1]?.toLowerCase();
  if (!next) return false;
  const pattern = new RegExp(`(?<![\\p{L}])${next}(?![\\p{L}])`, "giu");
  return sources.some((source) => [...source.matchAll(pattern)].some((match) => affirmedInFact(source, match.index, match[0])));
}

/** The term's class for logs (#613), never the term itself. */
function claimClass(term: string): string {
  if (/^(?:free|no[- ]cost)$/i.test(term)) return "free";
  if (/^guaranteed?$/i.test(term)) return "guarantee";
  return term.includes("%") ? "percent" : "currency";
}

export function commercialClaimIssues(result: InterviewResult, input: InterviewInput): string[] {
  return unsupportedTerms(result, input)
    .map((term) => `Unsupported commercial term [${claimClass(term)}]: ${term}. Omit it; do not convert a creative suggestion into a business fact.`);
}

/**
 * #613 last resort after a failed repair: drop only what states an unsupported term (question options,
 * recommendations, brief sentences). Null when nothing usable remains; the caller re-validates everything.
 */
export function withoutUnsupportedTerms(result: InterviewResult, terms: string[]): InterviewResult | null {
  const states = (text: string) => terms.some((term) => new RegExp(`(?<![\\p{L}\\p{N}-])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(text));
  if (result.ready) {
    if (!result.brief) return null;
    const brief = (result.brief.match(/[^.!?\n]+[.!?]*\s*/g) ?? [result.brief]).filter((sentence) => !states(sentence)).join("").trim();
    if (brief.length < 40) return null;
    return { ...result, brief, ...(result.recommendations ? { recommendations: result.recommendations.filter((item) => !states(`${item.label}\n${item.prompt}`)) } : {}) };
  }
  if (!result.question?.options) return null;
  const options = result.question.options.filter((option) => !states(option));
  return { ...result, question: { ...result.question, options, ...(options.length < 2 ? { allowText: true } : {}) } };
}

export function advisoryFactIssues(result: InterviewResult, input: InterviewInput): string[] {
  if (!input.preferences) return [];
  const exclusions = new Set(["no", "not", "never", "avoid", "without", "omit", "exclude"]);
  const hasPositivePhrase = (text: string, phrase: string) => {
    const words = normalized(text).split(" ");
    for (let index = 0; index + 2 < words.length; index++) {
      if (words.slice(index, index + 3).join(" ") === phrase &&
        !words.slice(Math.max(0, index - 4), index).some((word) => exclusions.has(word))) return true;
    }
    return false;
  };
  const output = result.ready
    ? [result.brief, ...(result.recommendations ?? []).flatMap((item) => [item.label, item.prompt])].join("\n")
    : result.question?.options?.join("\n") ?? "";
  const outputWords = normalized(output).split(" ");
  const advisoryValues = input.preferences.split("\n").flatMap((line) => {
    const quoteStart = line.indexOf('"');
    if (quoteStart < 0) return [];
    try {
      const value: unknown = JSON.parse(line.slice(quoteStart));
      return typeof value === "string" ? [normalized(value)] : [];
    } catch { return [normalized(line)]; }
  });
  const trustedFacts = [input.goal, ...(input.answers ?? []).map((answer) => answer.answer),
    input.brand.name, input.brand.description, input.brand.target_audience,
    ...(input.brand.usps ?? []), ...(input.brand.offers ?? []), ...(input.brand.locations ?? [])]
    .filter((value): value is string => typeof value === "string");
  const styleFields = new Set(["copy", "tone", "language", "style", "visual", "palette", "color", "colour", "layout", "image", "headline", "text", "composition"]);
  const styleDirections = new Set(["use", "write", "keep", "make", "choose", "try", "prefer", "with"]);
  for (let index = 0; index + 2 < outputWords.length; index++) {
    const phrase = outputWords.slice(index, index + 3).join(" ");
    if (!advisoryValues.some((value) => value.includes(phrase)) || trustedFacts.some((fact) => hasPositivePhrase(fact, phrase))) continue;
    if (outputWords.slice(Math.max(0, index - 4), index).some((word) => exclusions.has(word))) continue;
    if (outputWords.slice(index, index + 3).some((word) => styleFields.has(word)) &&
      outputWords.slice(Math.max(0, index - 4), index).some((word) => styleDirections.has(word))) continue;
    return ["Advisory-only wording cannot establish a business fact. Use verified Brand or current user facts, or ask for confirmation."];
  }
  return [];
}

const INTERVIEW_RULES: [string, string][] = [
  ["Follow-up recommendations", "duplicate-recommendations"],
  ["Question budget exhausted", "question-budget"],
  ["Options must be distinct", "duplicate-options"],
  ["This question repeats", "repeated-question"],
  ["These recommendations recycle", "recycled-options"],
  ["Unsupported commercial term", "unsupported-commercial-claim"],
  ["Advisory-only wording", "advisory-fact"],
];

/** Stable rule names for logs; never user text. */
export function interviewValidationRules(issues: string[]): string[] {
  return [...new Set(issues.map((issue) => {
    const rule = INTERVIEW_RULES.find(([prefix]) => issue.startsWith(prefix));
    const claim = rule?.[1] === "unsupported-commercial-claim" ? /^Unsupported commercial term \[(\w+)\]/.exec(issue) : null;
    if (claim) return `${rule![1]}:${claim[1]}`;
    if (rule) return rule[1];
    const path = issue.split(": ", 1)[0];
    return issue.includes(": ") && /^[\w.]*$/.test(path) ? `schema:${path || "root"}` : "other";
  }))];
}
