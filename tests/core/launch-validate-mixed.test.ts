import { afterEach, describe, expect, it, vi } from "vitest";
import recorded from "./fixtures/meta/launch-validate-mixed.json";
import { MetaClient } from "@/lib/meta/client";

// #781: a launch of one photo and one ready owner video must send exactly payloads Meta accepted with validate_only.
// Recorded by `scripts/record-meta-launch-validate.ts --mixed`: ads only validated, PAUSED parents deleted, no upload.

vi.mock("@/lib/security/ssrf", () => ({
  fetchPublicUrl: async () => new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])),
}));

type Exchange = { destination: string; kind: string; form: Record<string, string>; status: number; body: unknown };
const tape = recorded.tape as unknown as Exchange[];
const inputs = recorded.inputs;
const IDS: Record<string, string> = { campaigns: "CAMPAIGN", adsets: "ADSET", adcreatives: "CREATIVE", ads: "AD" };
const thumbnailUrl = "https://scontent.example/video-thumbnail.jpg";
const videoHeadline = (JSON.parse(tape.find((e) => e.kind === "adcreatives" && e.form.object_story_spec.includes("video_data"))!.form.object_story_spec) as { video_data: { title: string } }).video_data.title;

async function launch(destination: "instant_form" | "whatsapp") {
  const sent: { kind: string; form: Record<string, string> }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if ((init?.method ?? "GET") !== "POST") {
      const fields = url.searchParams.get("fields");
      if (url.pathname.endsWith("/PAGE") && fields === "access_token") return Response.json({ access_token: "page-token" });
      if (url.pathname.endsWith("/PAGE") && fields === "id,has_whatsapp_business_number,whatsapp_number") {
        return Response.json({ id: "PAGE", has_whatsapp_business_number: true, whatsapp_number: inputs.phone });
      }
      if (url.searchParams.get("type") === "adgeolocationmeta") return Response.json(recorded.geoMeta!.body, { status: recorded.geoMeta!.status });
      throw new Error(`Unexpected Graph read during a mixed launch: ${url.pathname}`);
    }
    const kind = url.pathname.split("/").pop()!;
    if (kind === "adimages") return Response.json({ images: { image: { hash: "FEED_HASH" } } });
    sent.push({ kind, form: Object.fromEntries([...(init!.body as URLSearchParams)].filter(([key]) => key !== "access_token")) });
    return Response.json({ id: IDS[kind] });
  });
  const meta = new MetaClient({ adAccountId: "act_ACCOUNT", pageId: "PAGE", accessToken: "test-token" });
  vi.spyOn(meta, "readAdVideo").mockResolvedValue({ status: "ready", thumbnailUrl, width: 1080, height: 1920, lengthSeconds: 12, instagramEligible: true });
  const base = { imageUrl: "https://example.com/photo.png", ...inputs.creative };
  await meta.createLeadCampaign({
    name: inputs.name, dailyBudgetRupees: inputs.dailyBudgetRupees, link: inputs.link,
    ageMin: inputs.ageMin, ageMax: inputs.ageMax, gender: inputs.gender as "all", location: inputs.location, interests: inputs.interests,
    creatives: [base, { ...base, headline: videoHeadline, videoId: "VIDEO" }],
    destination,
    ...(destination === "instant_form" ? { leadFormId: "LEAD_FORM" } : { whatsappGreeting: inputs.whatsappGreeting, whatsappNumber: inputs.phone, whatsappNumberSource: "page" as const, boundWhatsAppNumbers: [inputs.phone] }),
  });
  vi.restoreAllMocks();
  return sent;
}

afterEach(() => vi.restoreAllMocks());

describe("core: mixed photo and video launch payloads Meta accepted with validate_only (#781)", () => {
  it("every object in the tape was accepted, with each ad PAUSED", () => {
    for (const exchange of tape) expect(exchange, exchange.kind).toMatchObject({ status: 200, body: { success: true } });
    for (const destination of ["instant_form", "whatsapp"]) {
      const own = tape.filter((e) => e.destination === destination);
      expect(own.map((e) => e.kind)).toEqual(["campaigns", "adsets", "adcreatives", "ads", "adcreatives", "ads"]);
      expect(own.filter((e) => e.kind === "ads").every((e) => e.form.status === "PAUSED")).toBe(true);
    }
  });

  it.each(["instant_form", "whatsapp"] as const)("today's %s launch sends exactly the payloads Meta accepted", async (destination) => {
    const sent = await launch(destination);
    const expected = tape.filter((e) => e.destination === destination);
    expect(sent.map((s) => s.kind)).toEqual(expected.map((e) => e.kind));
    sent.forEach((s, i) => {
      expect(s.form, `${destination} ${s.kind} changed: re-record with scripts/record-meta-launch-validate.ts --mixed`).toEqual(expected[i].form);
    });
  });
});
