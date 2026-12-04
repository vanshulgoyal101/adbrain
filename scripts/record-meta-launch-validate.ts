/**
 * #419: records Meta's validate_only answer for every object AdBrain's real launch code
 * (`MetaClient.createLeadCampaign`) sends, for lead-form and WhatsApp campaigns, so
 * test:core can prove today's payloads are ones Meta accepted.
 *
 * Safety: ads are only ever validated, never created, so nothing can deliver or spend.
 * The parents an ad needs (a PAUSED campaign, a PAUSED ad set, a creative) exist only
 * for the recording and are deleted in `finally`. No image is uploaded: the launch code
 * gets an existing image hash from the account.
 *
 * #2273: `--no-facebook-reels` instead records the no-Reels test (WhatsApp and lead-form, with a
 * 9:16 so the placement creative is sent) into no-facebook-reels-validate.json, plus a control:
 * the default story rule, which still names facebook_reels, under the no-Reels ad set.
 *
 * #2598: `--website` records a website-visits launch (traffic campaign, WEBSITE ad set, link ad with UTM tags)
 * into launch-validate-website.json, plus validate_only creatives for the Shop now and Sign up buttons.
 *
 * #2713: `--website-conversions` records website leads and sales launches (OUTCOME_LEADS/OUTCOME_SALES, OFFSITE_CONVERSIONS
 * ad sets promoting the account's test pixel with LEAD/PURCHASE) into launch-validate-website-conversions.json, plus each
 * ad set's promoted_object as Meta stored it (the Page must survive for sync, pause and edit ownership checks).
 *
 * #781: `--mixed` records a launch of one photo and one ready owner video (no upload; the account's ready video is reused)
 * for lead-form and WhatsApp campaigns into launch-validate-mixed.json: the photo's link ad and the video's video_data ad
 * validated side by side in one ad set.
 *
 *   npx tsx --import ./scripts/trusted-server-cli.mjs --env-file=<.env.local> scripts/record-meta-launch-validate.ts [--no-facebook-reels | --website | --website-conversions]
 */
import "./lib/meta-write-gate";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { MetaClient, type AdDestination } from "@/lib/meta/client";
import type { WebsiteGoal } from "@/lib/types/campaign";
import { adSetReadbackLine } from "./meta-readback-log";

const GRAPH = "https://graph.facebook.com/v27.0/";
const VALIDATE = JSON.stringify(["validate_only"]);
const token = process.env.META_SYSTEM_USER_TOKEN!;
const account = `act_${process.env.META_AD_ACCOUNT_ID!.replace(/^act_/, "")}`;
const pageId = process.env.META_PAGE_ID!;
if (!token || !pageId) throw new Error("Needs META_SYSTEM_USER_TOKEN, META_AD_ACCOUNT_ID and META_PAGE_ID.");

/** Saved in the fixture; tests/core/launch-validate.test.ts replays the launch with them. */
const LAUNCH_INPUTS = {
  name: "AdBrain #419 validate (PAUSED, deleted after)",
  dailyBudgetRupees: 280,
  link: "https://adbrain.vanshul.com",
  ageMin: 25,
  ageMax: 55,
  gender: "all" as const,
  location: { cities: [{ key: "1021145" }, { key: "2676092" }, { key: "1035473" }] },
  creative: { headline: "Rooftop solar in 7 days", message: "Cut your power bill with rooftop solar.\nFree site visit.", description: "Free site visit in Tricity", cta: "Get Quote" },
  whatsappGreeting: { autofill: "Hi, I'd like a solar quote.", greeting: "Hi! Thanks for reaching out to Solaride." },
  // #741: Advantage+ with interest suggestions takes the out-of-area exclusions only at create (#499).
  interests: [{ id: "6003437140731", name: "Solar energy" }],
};
const PLACEHOLDER_PHONE = "+910000000000";

const NO_FACEBOOK_REELS = process.argv.includes("--no-facebook-reels");
const WEBSITE = process.argv.includes("--website");
const CONVERSIONS = process.argv.includes("--website-conversions");
const MIXED = process.argv.includes("--mixed");
if ([NO_FACEBOOK_REELS, WEBSITE, CONVERSIONS, MIXED].filter(Boolean).length > 1) throw new Error("Record one tape at a time.");

type Exchange = { destination: AdDestination; goal?: WebsiteGoal; kind: string; form: Record<string, string>; status: number; body: unknown };
const tape: Exchange[] = [];
const scrubs: [string, string][] = [[account, "act_ACCOUNT"], [pageId, "PAGE"]];
const scrub = <T>(value: T): T => JSON.parse(scrubs.reduce((text, [real, label]) => text.split(real).join(label), JSON.stringify(value)));
const created: { kind: string; id: string }[] = [];
/** #741: Meta's answer to the service-area read (region and country of each included place). */
let geoMeta: { path: string; status: number; body: unknown } | null = null;
/** #1932: each real creative's enhancement settings as Meta stored them, read before it is deleted. */
const creativeReadbacks: { destination: AdDestination; status: number; body: unknown }[] = [];
/** #2713: each conversion ad set as Meta stored it, read before it is deleted. */
const adSetReadbacks: { goal: WebsiteGoal; status: number; body: unknown }[] = [];
let goal: WebsiteGoal | undefined;

const realFetch = globalThis.fetch;
let destination: AdDestination = "instant_form";
let hashes: string[] = [];
let imageUploads = 0;

async function graphPost(path: string, form: Record<string, string>) {
  const res = await realFetch(`${GRAPH}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...form, access_token: token }),
  });
  return { status: res.status, body: await res.json() as Record<string, unknown> };
}

globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.href.startsWith(GRAPH) && (init?.method ?? "GET") === "GET" && url.searchParams.get("type") === "adgeolocationmeta") {
    const res = await realFetch(input, init);
    const body = await res.clone().json();
    url.searchParams.delete("access_token");
    geoMeta = { path: url.pathname.replace("/v27.0/", "") + url.search, status: res.status, body };
    return res;
  }
  if (!url.href.startsWith(GRAPH) || (init?.method ?? "GET") !== "POST") return realFetch(input, init);
  const path = url.pathname.replace("/v27.0/", "");
  const kind = path.split("/").pop()!;
  const form = Object.fromEntries([...(init!.body as URLSearchParams)].filter(([key]) => key !== "access_token"));
  if (kind === "adimages") {
    const hash = hashes[imageUploads++ % hashes.length];
    return Response.json({ images: { image: { hash } } });
  }
  if (!["campaigns", "adsets", "adcreatives", "ads"].includes(kind) || path !== `${account}/${kind}`) {
    throw new Error(`Refusing an unexpected POST: ${path}`);
  }
  if ((kind === "campaigns" || kind === "adsets" || kind === "ads") && form.status !== "PAUSED") {
    throw new Error(`Refusing a ${kind} POST that isn't PAUSED.`);
  }
  const validated = await graphPost(path, { ...form, execution_options: VALIDATE });
  tape.push({ destination, ...(goal ? { goal } : {}), kind, form, status: validated.status, body: validated.body });
  console.log(destination, kind, validated.status, JSON.stringify(validated.body).slice(0, 240));
  if (validated.status !== 200) return Response.json(validated.body, { status: validated.status });
  // Ads stop at validation. Parents are created briefly so the next object can be validated.
  if (kind === "ads") return Response.json({ id: "AD" });
  const real = await graphPost(path, form);
  if (real.status !== 200 || typeof real.body.id !== "string") return Response.json(real.body, { status: real.status });
  created.push({ kind, id: real.body.id });
  if (kind === "adcreatives") {
    const res = await realFetch(`${GRAPH}${real.body.id}?fields=degrees_of_freedom_spec&access_token=${encodeURIComponent(token)}`);
    creativeReadbacks.push({ destination, status: res.status, body: await res.json() });
    console.log(destination, "creative read-back", res.status);
  }
  if (kind === "adsets" && goal) {
    const res = await realFetch(`${GRAPH}${real.body.id}?fields=promoted_object,optimization_goal,destination_type,billing_event&access_token=${encodeURIComponent(token)}`);
    adSetReadbacks.push({ goal, status: res.status, body: await res.json() });
    console.log(adSetReadbackLine(goal, res.status, adSetReadbacks.at(-1)!.body));
  }
  scrubs.push([real.body.id, { campaigns: "CAMPAIGN", adsets: "ADSET", adcreatives: "CREATIVE" }[kind]!]);
  return Response.json({ id: real.body.id });
};

async function main() {
  const meta = new MetaClient({ adAccountId: account, pageId, accessToken: token });
  const images = await realFetch(`${GRAPH}${account}/adimages?fields=hash&limit=2&access_token=${encodeURIComponent(token)}`).then(r => r.json()) as { data?: { hash: string }[] };
  hashes = (images.data ?? []).map((image) => image.hash);
  if (hashes.length < 2) throw new Error("The account needs two existing images to reuse.");
  scrubs.push([hashes[0], "FEED_HASH"], [hashes[1], "STORY_HASH"]);
  const leadForm = (await meta.listLeadForms())[0];
  if (!leadForm) throw new Error("The Page needs a lead form.");
  scrubs.push([leadForm.id, "LEAD_FORM"]);
  const numbers = await meta.whatsappNumbers();
  const phone = numbers.page ?? numbers.business[0];
  if (!phone) throw new Error("The Page needs a WhatsApp number.");
  scrubs.push([phone, PLACEHOLDER_PHONE], [phone.slice(1), PLACEHOLDER_PHONE.slice(1)]);

  // No 9:16 image: production launches without one while #333's placement creative is off
  // (create-service.ts `storiesEnabled`). #447 adds it here when it turns stories back on.
  const base = {
    ...LAUNCH_INPUTS,
    creatives: [{ imageUrl: "https://avatars.githubusercontent.com/u/9919?v=4", ...LAUNCH_INPUTS.creative }],
  };
  // #2273: a 9:16 (the account's second image) so the placement creative's rules are validated too.
  const noReels = {
    ...base,
    name: "AdBrain #2273 validate (PAUSED, deleted after)",
    excludeFacebookReels: true,
    creatives: base.creatives.map((creative) => ({ ...creative, storyImage: new Uint8Array([0]) })),
  };
  try {
    if (NO_FACEBOOK_REELS) {
      destination = "instant_form";
      imageUploads = 0;
      await meta.createLeadCampaign({ ...noReels, destination, leadFormId: leadForm.id });
      destination = "whatsapp";
      imageUploads = 0;
      await meta.createLeadCampaign({ ...noReels, destination, whatsappNumber: phone, boundWhatsAppNumbers: [phone] });
      // Control: the same creative with the default story rule (facebook_reels named) under the no-Reels ad set.
      const adSetId = created.filter((o) => o.kind === "adsets").at(-1)!.id;
      const sent = tape.findLast((e) => e.destination === "whatsapp" && e.kind === "adcreatives")!.form;
      const feed = JSON.parse(sent.asset_feed_spec) as { asset_customization_rules: { customization_spec: { facebook_positions: string[] } }[] };
      feed.asset_customization_rules[0].customization_spec.facebook_positions = ["story", "facebook_reels"];
      const form = { name: "AdBrain #2273 control", adset_id: adSetId, status: "PAUSED", creative: JSON.stringify({ object_story_spec: JSON.parse(sent.object_story_spec), asset_feed_spec: feed }) };
      const validated = await graphPost(`${account}/ads`, { ...form, execution_options: VALIDATE });
      tape.push({ destination, kind: "control-ads-story-rule-with-facebook-reels", form, status: validated.status, body: validated.body });
      console.log("control", validated.status, JSON.stringify(validated.body).slice(0, 400));
    } else if (MIXED) {
      const list = await realFetch(`${GRAPH}${account}/advideos?fields=id&limit=25&access_token=${encodeURIComponent(token)}`).then(r => r.json()) as { data?: { id: string }[] };
      let videoId: string | null = null;
      for (const { id } of list.data ?? []) {
        const state = await meta.readAdVideo(id);
        if (state.status === "ready" && state.thumbnailUrl) { videoId = id; scrubs.push([id, "VIDEO"], [state.thumbnailUrl, "https://scontent.example/video-thumbnail.jpg"]); break; }
      }
      if (!videoId) throw new Error("The account needs a ready video (scripts/record-meta-ad-video.ts uploads one).");
      const mixed = { ...base, name: "AdBrain #781 validate (PAUSED, deleted after)", creatives: [
        ...base.creatives,
        { ...base.creatives[0], headline: "Rooftop solar, see it in action", videoId },
      ] };
      // Meta refuses some of the account's forms for lead ads (1892182); the first form it accepts is the one taped.
      destination = "instant_form";
      for (const form of await meta.listLeadForms()) {
        imageUploads = 0;
        const before = tape.length;
        try {
          await meta.createLeadCampaign({ ...mixed, destination, leadFormId: form.id });
          scrubs.push([form.id, "LEAD_FORM"]);
          break;
        } catch (error) {
          console.log("form refused", error instanceof Error ? error.message : error);
          tape.length = before;
        }
      }
      destination = "whatsapp";
      imageUploads = 0;
      await meta.createLeadCampaign({ ...mixed, destination, whatsappNumber: phone, boundWhatsAppNumbers: [phone] });
    } else if (CONVERSIONS) {
      const pixels = await realFetch(`${GRAPH}${account}/adspixels?fields=id&limit=2&access_token=${encodeURIComponent(token)}`).then(r => r.json()) as { data?: { id: string }[] };
      if (pixels.data?.length !== 1) throw new Error("The test account needs exactly one pixel (#2717).");
      const pixelId = pixels.data[0].id;
      scrubs.push([pixelId, "PIXEL"]);
      destination = "website";
      for (const g of ["leads", "sales"] as const) {
        goal = g;
        imageUploads = 0;
        await meta.createLeadCampaign({ ...base, name: "AdBrain #2713 validate (PAUSED, deleted after)", destination, websiteGoal: g, pixelId });
      }
    } else if (WEBSITE) {
      destination = "website";
      imageUploads = 0;
      await meta.createLeadCampaign({ ...base, name: "AdBrain #2598 validate (PAUSED, deleted after)", destination });
      // The other website buttons, validated on the same link ad (nothing is created).
      const sent = tape.findLast((e) => e.destination === "website" && e.kind === "adcreatives")!.form;
      for (const type of ["SHOP_NOW", "SIGN_UP"]) {
        const story = JSON.parse(sent.object_story_spec) as { link_data: { call_to_action: { type: string } } };
        story.link_data.call_to_action.type = type;
        const form = { ...sent, object_story_spec: JSON.stringify(story) };
        const validated = await graphPost(`${account}/adcreatives`, { ...form, execution_options: VALIDATE });
        tape.push({ destination, kind: `adcreatives-cta-${type}`, form, status: validated.status, body: validated.body });
        console.log("cta", type, validated.status, JSON.stringify(validated.body).slice(0, 400));
      }
    } else {
      destination = "instant_form";
      imageUploads = 0;
      await meta.createLeadCampaign({ ...base, destination, leadFormId: leadForm.id });
      destination = "whatsapp";
      imageUploads = 0;
      await meta.createLeadCampaign({ ...base, destination, whatsappNumber: phone, boundWhatsAppNumbers: [phone] });
    }
  } finally {
    for (const object of [...created].reverse().filter((o) => o.kind !== "adsets")) {
      const res = await realFetch(`${GRAPH}${object.id}?access_token=${encodeURIComponent(token)}`, { method: "DELETE" });
      console.log("delete", object.kind, res.status);
    }
  }
  for (const exchange of tape) {
    const instagram = exchange.form.object_story_spec ? (JSON.parse(exchange.form.object_story_spec) as { instagram_user_id?: string }).instagram_user_id : undefined;
    if (instagram) scrubs.push([instagram, "INSTAGRAM"]);
  }
  const file = join(process.cwd(), `tests/core/fixtures/meta/${NO_FACEBOOK_REELS ? "no-facebook-reels-validate" : MIXED ? "launch-validate-mixed" : CONVERSIONS ? "launch-validate-website-conversions" : WEBSITE ? "launch-validate-website" : "launch-validate"}.json`);
  const name = NO_FACEBOOK_REELS ? { name: noReels.name } : MIXED ? { name: "AdBrain #781 validate (PAUSED, deleted after)" } : CONVERSIONS ? { name: "AdBrain #2713 validate (PAUSED, deleted after)" } : WEBSITE ? { name: "AdBrain #2598 validate (PAUSED, deleted after)" } : {};
  writeFileSync(file, `${JSON.stringify(scrub({ recordedAt: new Date().toISOString(), inputs: { ...LAUNCH_INPUTS, ...name, phone: PLACEHOLDER_PHONE }, geoMeta, creativeReadbacks, ...(CONVERSIONS ? { adSetReadbacks } : {}), tape }), null, 2)}\n`);
  console.log(`launch-validate: ${tape.length} validated objects`);
}

main().catch((error) => { console.error(error); process.exit(1); });
