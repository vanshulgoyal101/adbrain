import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

// One Hindi form per core term. "avoid" lists spellings we replaced; Meta
// product names such as "ऐड अकाउंट" and "ऐड सेट" stay as Meta shows them.
const GLOSSARY: { term: string; use: string; avoid: RegExp[] }[] = [
  { term: "ad", use: "विज्ञापन", avoid: [/ऐड(?! (अकाउंट|सेट))/u] },
  { term: "campaign", use: "कैंपेन", avoid: [/अभियान/u, /कैम्पेन/u, /\bcampaigns?\b/iu] },
  { term: "enquiry", use: "पूछताछ", avoid: [/इन्क्वायरी|इंक्वायरी|एन्क्वायरी/u] },
  { term: "sale", use: "बिक्री", avoid: [/वेबसाइट खरीद/u] },
  { term: "spend", use: "खर्च", avoid: [/व्यय|ख़र्च|खर्चा/u] },
  { term: "each", use: "हर", avoid: [/प्रत्येक/u] },
  { term: "click", use: "क्लिक", avoid: [/क्लीक|क्लिक्स/u] },
  { term: "install", use: "इंस्टॉल", avoid: [/इन्स्टॉल|इंस्टाल/u] },
  { term: "budget", use: "बजट", avoid: [/बजेट/u] },
  { term: "results", use: "नतीजे", avoid: [/परिणाम|रिज़ल्ट|रिजल्ट/u] },
  { term: "launch", use: "लॉन्च", avoid: [/लांच/u] },
  { term: "pause", use: "रोकें", avoid: [/पॉज़?|पाउज़/u] },
  { term: "review", use: "रिव्यू", avoid: [/समीक्षा/u, /जांच/u] },
  { term: "WhatsApp", use: "WhatsApp", avoid: [/व्हाट्स(ऐप|एप|अप)|वॉट्स(ऐप|एप)/u] },
  { term: "Meta", use: "Meta", avoid: [/मेटा/u] },
];

const strings: { path: string; text: string }[] = [];
(function walk(node: unknown, path: string) {
  if (typeof node === "string") strings.push({ path, text: node });
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
  }
})(hi, "");

const keysOf = (node: unknown, path = ""): string[] =>
  node && typeof node === "object"
    ? Object.entries(node).flatMap(([k, v]) => keysOf(v, path ? `${path}.${k}` : k))
    : [path];

describe("Hindi glossary", () => {
  it("keeps every key the English file has (a word swap must not touch keys)", () => {
    expect(keysOf(hi).sort()).toEqual(keysOf(en).sort());
  });

  it("leaves no English in tonight's new Hindi words (brand names and tags aside)", () => {
    const tonight = /^(home\.|enquiries\.(export|bulk|list)\.|notices\.studioTexts\.share|create\.starters|campaigns\.card\.)/;
    const allowed = new Set(["AdBrain", "Meta", "WhatsApp", "Instagram", "Facebook", "Ads", "Manager", "IST", "CSV", "Send", "strong"]);
    const english = strings
      .filter((s) => tonight.test(s.path))
      .flatMap((s) =>
        (s.text.replace(/\{[^}]*\}/g, "").match(/[A-Za-z]{2,}/g) ?? [])
          .filter((w) => !allowed.has(w))
          .map((w) => `${s.path}: ${w}`),
      );
    expect(english).toEqual([]);
  });

  for (const { term, use, avoid } of GLOSSARY) {
    it(`uses ${use} for "${term}"`, () => {
      const hits = strings
        .filter((s) => avoid.some((re) => re.test(s.text)))
        .map((s) => s.path);
      expect(hits).toEqual([]);
    });
  }
});
