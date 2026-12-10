// #3567: what the WS1 first-timer walk expects per market. The walk itself is shared; only the account, the pasted bio
// and these money/locale checks differ (#3514 Canadian pilot, #3599 US).
// Nothing from the Indian market may reach a Canadian or US first-timer.
const FROM_INDIA = [
  { name: "rupee sign", pattern: /₹|\bINR\b|\bRs\.?\s?\d/ },
  { name: "+91 default", pattern: /\+91\b/ },
  { name: "Hindi script", pattern: /[\u0900-\u097F]/u },
  { name: "Hinglish suggestion", pattern: /\b(?:bhai|didi|dhanyavaad|namaste|ji haan|kharidiye)\b/i },
  { name: "WhatsApp-only India wording", pattern: /\b(?:lakh|crore|Mohali|Chandigarh)\b/i },
  { name: "IST time", pattern: /\bIST\b/ },
];

const PROFILES = {
  IN: {
    emailEnv: "WS1_EMAIL",
    bio: "Sweet Crumbs Bakery, Mohali Phase 7 | Eggless cakes, brownies and custom birthday cakes | Same-day delivery in Mohali, Chandigarh and Zirakpur | Order on WhatsApp 98140 00000 | Flat 10% off on first order",
    stopsAt: /Stops at ₹[\d,]+/,
    stopsAtLabel: "Step 3 shows the cap ('Stops at ₹…')",
    foreign: [],
  },
  CA: {
    emailEnv: "WS1_CA_EMAIL",
    bio: "Maple Leaf Cleaning, Mississauga ON | Home and office cleaning, move-out cleans and deep cleans | Serving Toronto, Mississauga and Brampton | Call or text 416 555 0142 | 10% off your first clean",
    stopsAt: /Stops at (?:CA\$|CAD\s?)[\d,]+/,
    stopsAtLabel: "Step 3 shows the cap in CAD ('Stops at CA$…')",
    foreign: FROM_INDIA,
  },
  US: {
    emailEnv: "WS1_US_EMAIL",
    bio: "Lone Star Lawn Care, Austin TX | Mowing, edging and seasonal cleanups for homes and small offices | Serving Austin, Round Rock and Cedar Park | Call or text 512 555 0142 | 10% off your first mow",
    stopsAt: /Stops at (?:US\$|\$|USD\s?)[\d,]+/,
    stopsAtLabel: "Step 3 shows the cap in USD ('Stops at $…')",
    // #3541: a Texas business once showed +91; any dial code but +1 on the Review text is a failure.
    foreign: [...FROM_INDIA, { name: "non-US dial code", pattern: /\+(?!1\b)\d{1,3}[\s-]?\(?\d/ }],
  },
};

export function parseMarket(argv) {
  const at = argv.indexOf("--market");
  const code = (at >= 0 ? argv[at + 1] : "IN")?.toUpperCase();
  if (!PROFILES[code]) throw new Error(`Unknown --market "${argv[at + 1] ?? ""}"; use ${Object.keys(PROFILES).join(" or ")}.`);
  return { code, ...PROFILES[code] };
}

/** Names of the foreign-market things visible in `text` (empty for IN, which has none to forbid). */
export function foreignFindings(profile, text) {
  return profile.foreign.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name);
}
