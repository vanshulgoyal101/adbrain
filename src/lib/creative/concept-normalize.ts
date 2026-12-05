import { META_CTAS } from "@/lib/templates/ads";
import type { creativeConceptSchema } from "./concept";

// Primary text Meta shows on mobile before "See more" (#194).
export const FOLD_CHARACTERS = 125;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

function clipAtWord(text: string, max: number): string {
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return (space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:\-–—]+$/u, "");
}

function clipField(value: unknown, max: number | null): unknown {
  if (typeof value !== "string" || max === null) return value;
  const text = value.trim();
  return text.length > max ? clipAtWord(text, max) : text;
}

/**
 * #1544: a link description over its limit is cut back to its last full sentence, else its last clause (keeping at
 * least half the limit), never mid-thought ('…Ask for a quote on'). With neither, it stays too long, so validation
 * fails and the one repair rewrites it.
 */
export function clipToThought(value: unknown, max: number | null): unknown {
  if (typeof value !== "string" || max === null) return value;
  const text = value.trim();
  if (text.length <= max) return text;
  let sentence = -1;
  for (const match of text.matchAll(/(?<!\b(?:rs|dr|mr|mrs|ms|st|no|sr|jr|ph|vs|etc|approx|govt|pvt|ltd|co|inc))[.!?।](?=\s|$)/giu)) if (match.index < max) sentence = match.index;
  if (sentence >= 0) return text.slice(0, sentence + 1);
  const clause = Math.max(...[...text.slice(0, max).matchAll(/\s*[,;:—–]\s/gu)].map((match) => match.index));
  return clause >= max / 2 ? text.slice(0, clause) : text;
}

// The "center" layout is a left-side text panel, so "left" (Groq, Oct 21) maps there; "right" has no layout.
function placement(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const text = value.trim().toLowerCase();
  if (/\b(?:top|upper)\b/.test(text)) return "top";
  if (/\b(?:bottom|lower)\b/.test(text)) return "bottom";
  if (/\b(?:center|centre|middle|left)\b/.test(text)) return "center";
  return value;
}

const ctaKey = (value: string) => value.toLowerCase().replace(/[^a-z]/g, "");

// One paragraph becomes sentence lines of at most FOLD_CHARACTERS, without changing a word.
// #713: a line over the fold is rewrapped at its sentence ends, even when the text has other line breaks.
function shortLines(value: unknown): unknown {
  if (typeof value !== "string" || !value.split("\n").some((line) => line.trim().length > FOLD_CHARACTERS)) return value;
  return value.trim().split("\n").map((paragraph) => {
    if (paragraph.trim().length <= FOLD_CHARACTERS) return paragraph;
    const lines: string[] = [];
    for (const sentence of paragraph.trim().split(/(?<=[.!?।])\s+(?=\S)/u)) {
      const last = lines.length - 1;
      if (last >= 0 && lines[last].length + 1 + sentence.length <= FOLD_CHARACTERS) lines[last] += ` ${sentence}`;
      else lines.push(sentence);
    }
    return lines.join("\n");
  }).join("\n");
}

// Fix cosmetic slips once; headline and primary text are never clipped, so they still fail when too long.
// The schema's shape is passed in so this module never imports concept.ts at runtime.
export function normalizeDraft(value: unknown, shape: typeof creativeConceptSchema.shape): unknown {
  if (!isRecord(value)) return value;
  const visual = isRecord(value.visual) ? {
    ...value.visual,
    medium: clipField(value.visual.medium, shape.visual.shape.medium.maxLength),
    direction: clipField(value.visual.direction, shape.visual.shape.direction.maxLength),
    textPlacement: placement(value.visual.textPlacement),
  } : value.visual;
  const cta = typeof value.cta === "string"
    ? META_CTAS.find((option) => ctaKey(option) === ctaKey(value.cta as string)) ?? value.cta
    : value.cta;
  const supportingText = typeof value.supportingText === "string" ? value.supportingText.trim() : null;
  const quotes = typeof value.sourceQuotes === "string" ? [value.sourceQuotes] : value.sourceQuotes;
  const sourceQuotes = Array.isArray(quotes)
    ? quotes.map((quote) => (typeof quote === "string" ? quote.trim() : quote)).filter((quote) => quote !== "")
    : quotes;
  return {
    ...value,
    primary_text: shortLines(value.primary_text),
    description: clipToThought(value.description, shape.description.maxLength),
    rationale: clipField(value.rationale, shape.rationale.maxLength),
    cta,
    visual,
    // An optional on-image line: drop it rather than cut it mid-thought.
    supportingText: supportingText && supportingText.length <= (shape.supportingText.unwrap().maxLength ?? 64)
      ? supportingText : null,
    sourceQuotes,
  };
}
