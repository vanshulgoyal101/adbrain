// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Business } from "@/lib/types";

const getPrimaryBusiness = vi.hoisted(() => vi.fn());
const getBrandAssets = vi.hoisted(() => vi.fn(async () => [] as { type: string }[]));
// An owner whose campaign has gone live sees the full Create; a first-timer gets the setup step (#1270).
const hasLaunchedCampaign = vi.hoisted(() => vi.fn(async () => true));
const getSetupCreativeBatch = vi.hoisted(() => vi.fn(async () => ({ ads: [], newest: null })));
const getApprovedCreatives = vi.hoisted(() => vi.fn(async () => [] as unknown[]));
vi.mock("@/lib/supabase/queries", () => ({ getPrimaryBusiness, getBrandAssets, hasLaunchedCampaign, getSetupCreativeBatch, getApprovedCreatives }));
const setupProps = vi.hoisted(() => vi.fn());
vi.mock("@/components/setup-ads-step", () => ({ SetupAdsStep: (props: unknown) => { setupProps(props); return <div>Setup step 2</div>; } }));
const mediaOn = vi.hoisted(() => ({ value: false }));
const videoOn = vi.hoisted(() => ({ value: false }));
const overlayOn = vi.hoisted(() => ({ value: true }));
vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return { ...actual, getEnv: () => ({ AD_DESIGN_OVERLAY: overlayOn.value }) };
});
const pickedMediaViews = vi.hoisted(() => vi.fn<(client: unknown, businessId: string, ids: string[], allowVideos?: boolean) => Promise<unknown[]>>(async () => []));
vi.mock("@/lib/media/store", () => ({ mediaUploadsEnabled: () => mediaOn.value, mediaVideoEnabled: () => videoOn.value, pickedMediaViews }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rls: true }) }));
const assistantProps = vi.hoisted(() => vi.fn());
vi.mock("@/components/ad-assistant", () => ({ AdAssistant: (props: unknown) => { assistantProps(props); return <div>Assistant</div>; } }));
// #1438: the owner's language comes from the app-language cookie; unset is English.
const appLanguage = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/headers", () => {
  const all = () => (appLanguage.value ? [{ name: "adbrain_lang", value: appLanguage.value }] : []);
  return { cookies: async () => ({ getAll: all, get: (name: string) => all().find((c) => c.name === name), set: () => {} }) };
});

const sparse = {
  id: "b1",
  name: "New Bakery",
  description: "Fresh bread daily",
  brand_voice: null,
  target_audience: null,
  locations: [],
  offers: [],
  phone: null,
} as unknown as Business;

// The page's first import is slow on a loaded machine; load it once outside any test's 15s budget.
beforeAll(() => import("@/app/(app)/create/page"), 60_000);

describe("Create page business details (#169)", () => {
  it("names the Brand facts a new business has not added yet", async () => {
    getPrimaryBusiness.mockResolvedValue(sparse);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    render(await CreatePage());
    expect(
      screen.getByText("Not added yet: offers or prices, service areas, phone number. Ads leave these out."),
    ).toBeInTheDocument();
  });

  // #847: one line points to Your business instead of repeating its facts.
  it("links to Your business and has no note when the facts are there", async () => {
    getPrimaryBusiness.mockResolvedValue({
      ...sparse,
      offers: ["Rs 99 loaf"],
      locations: ["Jaipur"],
      phone: "+91 98765 43210",
    });
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    render(await CreatePage());
    expect(screen.getByText("Using New Bakery's details.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit your business" })).toHaveAttribute("href", "/brand");
    expect(screen.queryByText("Rs 99 loaf")).not.toBeInTheDocument();
    expect(screen.queryByText(/Not added yet/)).not.toBeInTheDocument();
  });

  it("#778: with uploads on, offers the entry choice: Make ads with AI · Use my photos; off, no choice", async () => {
    getPrimaryBusiness.mockResolvedValue(sparse);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    const { unmount } = render(await CreatePage());
    expect(screen.queryByRole("navigation", { name: "How to make ads" })).not.toBeInTheDocument();
    unmount();
    mediaOn.value = true;
    try {
      render(await CreatePage());
      expect(screen.getByRole("link", { name: "Make ads with AI" })).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("link", { name: "Make ads with AI" })).toHaveAttribute("href", "#create-flow");
      expect(screen.getByRole("link", { name: "Use my photos" })).toHaveAttribute("href", "/assets");
    } finally { mediaOn.value = false; }
  });

  it("#780: passes ready videos from ?media= to owner-written Create", async () => {
    const video = {
      id: "33333333-3333-4333-8333-333333333333", kind: "video", name: "Reel", tags: [], width: 1080, height: 1920,
      bytes: 1, durationMs: 30_000, fit: null, url: "https://example.com/reel.mp4", createdAt: "2026-11-03T00:00:00Z",
    };
    getPrimaryBusiness.mockResolvedValue(sparse);
    mediaOn.value = true;
    videoOn.value = true;
    pickedMediaViews.mockResolvedValue([video]);
    try {
      const { default: CreatePage } = await import("@/app/(app)/create/page");
      render(await CreatePage({ searchParams: Promise.resolve({ all: "1", media: video.id }) }));
      expect(pickedMediaViews).toHaveBeenCalledWith({ rls: true }, sparse.id, [video.id], true);
      expect(screen.queryByRole("radiogroup", { name: "Who writes the words" })).toBeNull();
      expect(screen.getByLabelText("Picked video 1")).toHaveAttribute("src", video.url);
    } finally {
      mediaOn.value = false;
      videoOn.value = false;
      pickedMediaViews.mockResolvedValue([]);
    }
  });

  it("asks for a logo and real photos until the Brand has them (#195)", async () => {
    getPrimaryBusiness.mockResolvedValue(sparse);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    const { unmount } = render(await CreatePage());
    expect(screen.getByText(/Add your logo and 1–3 real photos/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add photos" })).toHaveAttribute("href", "/brand#brand-assets");
    unmount();

    getPrimaryBusiness.mockResolvedValue({ ...sparse, logo_url: "https://example.com/logo.png" });
    getBrandAssets.mockResolvedValue([{ type: "product_photo" }]);
    render(await CreatePage());
    expect(screen.queryByRole("link", { name: "Add photos" })).not.toBeInTheDocument();
  });
});

describe("Create page for a first-timer (#1270)", () => {
  const usable = { ...sparse, vertical: "Bakery", locations: ["Jaipur"], offers: ["Free cake"], phone: "9876543210" } as unknown as Business;

  it("is setup step 2 until a campaign has gone live; ?all=1 opens the full Create", async () => {
    getPrimaryBusiness.mockResolvedValue(usable);
    hasLaunchedCampaign.mockResolvedValue(false);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    const { unmount } = render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Setup step 2")).toBeInTheDocument();
    unmount();
    render(await CreatePage({ searchParams: Promise.resolve({ all: "1" }) }));
    expect(screen.queryByText("Setup step 2")).toBeNull();
  });

  it("#1432: step 2 offers only ads made from today's step 1; older ones get new ads made", async () => {
    getPrimaryBusiness.mockResolvedValue(usable);
    hasLaunchedCampaign.mockResolvedValue(false);
    const { setupGoal } = await import("@/lib/creative/setup-picks");
    const made = (id: string, goal: string) => ({ id, headline: id, generation: { sourceFacts: [goal] } });
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    getSetupCreativeBatch.mockResolvedValue({ ads: [made("solar", "Get WhatsApp enquiries for rooftop solar in Mohali, leading with: Free site survey")], newest: null } as never);
    const { unmount } = render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(setupProps.mock.lastCall?.[0]).toMatchObject({ initialAds: [] });
    unmount();
    getSetupCreativeBatch.mockResolvedValue({ ads: [made("today", setupGoal(usable))], newest: null } as never);
    render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(setupProps.mock.lastCall?.[0].initialAds).toEqual([expect.objectContaining({ id: "today" })]);
  });

  it("shows the full Create when the check fails", async () => {
    getPrimaryBusiness.mockResolvedValue(sparse);
    hasLaunchedCampaign.mockRejectedValue(new Error("down"));
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(screen.queryByText("Setup step 2")).toBeNull();
  });

  it("#1475: earlier ads (Studio-made, or from older details) reach step 2 as 'earlier', so nothing paid auto-starts", async () => {
    getPrimaryBusiness.mockResolvedValue(usable);
    hasLaunchedCampaign.mockResolvedValue(false);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    getSetupCreativeBatch.mockResolvedValue({ ads: [{ id: "old", generation: { sourceFacts: ["older details"] } }], newest: null } as never);
    const { unmount } = render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(setupProps.mock.lastCall?.[0]).toMatchObject({ initialAds: [], earlier: true });
    unmount();
    getSetupCreativeBatch.mockResolvedValue({ ads: [], newest: null });
    getApprovedCreatives.mockResolvedValue([{ id: "studio" }] as never);
    const second = render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(setupProps.mock.lastCall?.[0]).toMatchObject({ initialAds: [], earlier: true });
    second.unmount();
    getApprovedCreatives.mockResolvedValue([]);
    render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(setupProps.mock.lastCall?.[0]).toMatchObject({ initialAds: [], earlier: false });
  });

  it("#1934: after a launch, ?again=1 runs step 2 again as 'earlier' (a batch starts only from step 1's tap)", async () => {
    getPrimaryBusiness.mockResolvedValue(usable);
    hasLaunchedCampaign.mockResolvedValue(true);
    getSetupCreativeBatch.mockResolvedValue({ ads: [{ id: "old", generation: { sourceFacts: ["older details"] } }], newest: null } as never);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    render(await CreatePage({ searchParams: Promise.resolve({ again: "1" }) }));
    expect(setupProps.mock.lastCall?.[0]).toMatchObject({ initialAds: [], earlier: true, again: true });
  });

  it("+ lands here; a first-timer without the five facts resumes at step 1 (#1272)", async () => {
    getPrimaryBusiness.mockResolvedValue(sparse);
    hasLaunchedCampaign.mockResolvedValue(false);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    await expect(CreatePage({ searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_REDIRECT");
  });

  it("#2646: a website business with its link and no phone reaches step 2; no phone is listed as missing", async () => {
    const site = { ...usable, phone: null, website: "https://bakery.in", default_destination: "website" } as unknown as Business;
    getPrimaryBusiness.mockResolvedValue(site);
    hasLaunchedCampaign.mockResolvedValue(false);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    const { unmount } = render(await CreatePage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Setup step 2")).toBeInTheDocument();
    unmount();
    render(await CreatePage({ searchParams: Promise.resolve({ all: "1" }) }));
    expect(screen.getByRole("heading", { name: "Create ads" })).toBeInTheDocument();
    expect(screen.queryByText(/phone number/)).toBeNull();
  });

  it("#780 slice 2a: library photos (?photos=) show above the brief and go to Create as mediaIds, only with the flag on", async () => {
    getPrimaryBusiness.mockResolvedValue(usable);
    hasLaunchedCampaign.mockResolvedValue(true);
    const photo = { id: "11111111-1111-4111-8111-111111111111", kind: "image", name: "Shop front", tags: [], width: 1080, height: 1350, bytes: 1, durationMs: null, fit: null, url: "https://example.com/p.jpg", createdAt: "2026-11-03T00:00:00Z" };
    const video = { ...photo, id: "22222222-2222-4222-8222-222222222222", kind: "video", name: "Promo clip", url: "https://example.com/promo.mp4", durationMs: 10_000 };
    pickedMediaViews.mockResolvedValue([photo, video]);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    mediaOn.value = false;
    const off = render(await CreatePage({ searchParams: Promise.resolve({ all: "1", photos: photo.id }) }));
    expect(pickedMediaViews).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: "Your photos (1)" })).toBeNull();
    off.unmount();
    mediaOn.value = true;
    try {
      assistantProps.mockClear();
      render(await CreatePage({ searchParams: Promise.resolve({ all: "1", photos: `${photo.id},not-an-id` }) }));
      expect(pickedMediaViews).toHaveBeenCalledWith({ rls: true }, usable.id, [photo.id, "not-an-id"], false);
      expect(screen.getByRole("heading", { name: "Your photos (1)" })).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Shop front" })).toHaveAttribute("src", photo.url);
      expect(screen.queryByRole("img", { name: "Promo clip" })).toBeNull();
      expect(screen.getByRole("status")).toHaveTextContent("Videos aren't supported in Create yet. Choose photos instead.");
      expect(assistantProps).toHaveBeenLastCalledWith(expect.objectContaining({ mediaIds: [photo.id] }));
      fireEvent.click(screen.getByRole("button", { name: "Remove photo 1" }));
      expect(screen.queryByRole("heading", { name: "Your photos (1)" })).toBeNull();
      expect(assistantProps).toHaveBeenLastCalledWith(expect.objectContaining({ mediaIds: [] }));
    } finally {
      mediaOn.value = false;
    }
  });

  it("#780: the picked-photo form respects the server's drawing setting", async () => {
    getPrimaryBusiness.mockResolvedValue(usable);
    const photo = { id: "11111111-1111-4111-8111-111111111111", kind: "image", name: "Shop front", tags: [], width: 1080, height: 1350, bytes: 1, durationMs: null, fit: null, url: "https://example.com/p.jpg", createdAt: "2026-11-03T00:00:00Z" };
    pickedMediaViews.mockResolvedValue([photo]);
    mediaOn.value = true;
    overlayOn.value = false;
    try {
      const { default: CreatePage } = await import("@/app/(app)/create/page");
      render(await CreatePage({ searchParams: Promise.resolve({ all: "1", photos: photo.id }) }));
      fireEvent.click(screen.getByRole("radio", { name: "I'll write them" }));
      expect(screen.queryByRole("checkbox", { name: "Put the headline on the photo" })).toBeNull();
    } finally {
      mediaOn.value = false;
      overlayOn.value = true;
    }
  });

  it("no service area is not usable: step 2 sends the first-timer back to step 1 (#1136 CEO)", async () => {
    getPrimaryBusiness.mockResolvedValue({ ...usable, locations: [" "] });
    hasLaunchedCampaign.mockResolvedValue(false);
    const { default: CreatePage } = await import("@/app/(app)/create/page");
    await expect(CreatePage({ searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_REDIRECT");
  });

});

describe("Create page in Hindi (#1438)", () => {
  it("#780: a selected video opens the owner-written editor instead of the photo AI path", async () => {
    const clip = {
      id: "33333333-3333-4333-8333-333333333333", kind: "video", name: "Shop reel", tags: [], width: 1080, height: 1920, bytes: 1,
      durationMs: 30_000, fit: null, url: "https://example.com/shop.mp4", createdAt: "2026-11-03T00:00:00Z",
    };
    getPrimaryBusiness.mockResolvedValue(sparse);
    pickedMediaViews.mockResolvedValueOnce([clip]);
    mediaOn.value = true;
    videoOn.value = true;
    try {
      const { default: CreatePage } = await import("@/app/(app)/create/page");
      render(await CreatePage({ searchParams: Promise.resolve({ all: "1", media: clip.id }) }));
      expect(pickedMediaViews).toHaveBeenCalledWith({ rls: true }, sparse.id, [clip.id], true);
      expect(screen.getByRole("form", { name: "Your words for each ad" })).toBeInTheDocument();
      expect(screen.queryByText("Assistant")).toBeNull();
    } finally {
      mediaOn.value = false;
      videoOn.value = false;
    }
  });

  it("#780: passes the Hindi selection words to owner-written ads", async () => {
    const photo = { id: "11111111-1111-4111-8111-111111111111", kind: "image", name: "Shop", tags: [], width: 1080, height: 1350, bytes: 1, durationMs: null, fit: null, url: "https://example.com/p.jpg", createdAt: "2026-11-03T00:00:00Z" };
    getPrimaryBusiness.mockResolvedValue(sparse);
    pickedMediaViews.mockResolvedValue([photo]);
    appLanguage.value = "hi";
    mediaOn.value = true;
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      creatives: [{ id: "c1", headline: "मेरी दुकान", image_url: null, status: "draft" }], warnings: [[]],
    })));
    try {
      const { default: CreatePage } = await import("@/app/(app)/create/page");
      render(await CreatePage({ searchParams: Promise.resolve({ all: "1", photos: photo.id }) }));
      fireEvent.click(screen.getByRole("radio", { name: "ख़ुद लिखें" }));
      fireEvent.change(screen.getByLabelText("हेडलाइन"), { target: { value: "मेरी दुकान" } });
      fireEvent.change(screen.getByLabelText("मुख्य टेक्स्ट"), { target: { value: "आज आइए।" } });
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "विज्ञापन सेव करें" })); });
      expect(screen.getByRole("button", { name: "चुनने के लिए टैप करें: मेरी दुकान" })).toBeInTheDocument();
    } finally {
      appLanguage.value = undefined;
      mediaOn.value = false;
      vi.unstubAllGlobals();
    }
  });

  it("says the header, entry choice, steps and business details in Hindi, marked lang='hi'", async () => {
    getPrimaryBusiness.mockResolvedValue(sparse);
    getBrandAssets.mockResolvedValue([]);
    hasLaunchedCampaign.mockResolvedValue(true);
    appLanguage.value = "hi";
    mediaOn.value = true;
    try {
      const { default: CreatePage } = await import("@/app/(app)/create/page");
      render(await CreatePage());
      expect(screen.getByRole("heading", { name: "विज्ञापन बनाएँ" }).closest("header")).toHaveAttribute("lang", "hi");
      expect(screen.getByRole("navigation", { name: "विज्ञापन कैसे बनाएँ" })).toHaveAttribute("lang", "hi");
      expect(screen.getByRole("link", { name: "AI से विज्ञापन बनाएँ" })).toHaveAttribute("href", "#create-flow");
      expect(screen.getByRole("link", { name: "अपनी फ़ोटो लगाएँ" })).toHaveAttribute("href", "/assets");
      expect(screen.getByRole("list", { name: "विज्ञापन के चरण" }).textContent).toBe("ब्रीफ़बनाएँजाँचेंलॉन्च");
      const details = screen.getByRole("complementary", { name: "आपके बिज़नेस की जानकारी" });
      expect(details).not.toHaveAttribute("lang");
      expect(screen.getByText("New Bakery की जानकारी इस्तेमाल हो रही है।")).toHaveAttribute("lang", "hi");
      expect(screen.getByText("अभी नहीं जोड़ा: ऑफ़र या दाम, सेवा वाले इलाके, फ़ोन नंबर। विज्ञापनों में ये नहीं होंगे।")).toHaveAttribute("lang", "hi");
      expect(screen.getByText(/अपना लोगो और 1–3 असली फ़ोटो .* जोड़ें ताकि विज्ञापन आपके बिज़नेस जैसे दिखें।/)).toHaveAttribute("lang", "hi");
      expect(screen.getByRole("link", { name: "फ़ोटो जोड़ें" })).toHaveAttribute("href", "/brand#brand-assets");
      expect(document.body.textContent).not.toMatch(/Create ads|Not added yet|Edit your business|Steps to an ad/);
    } finally { appLanguage.value = undefined; mediaOn.value = false; }
  });

  it("asks for a business first in Hindi", async () => {
    getPrimaryBusiness.mockResolvedValue(null);
    appLanguage.value = "hi";
    try {
      const { default: CreatePage } = await import("@/app/(app)/create/page");
      render(await CreatePage());
      expect(screen.getByRole("heading", { name: "विज्ञापन बनाएँ" })).toHaveAttribute("lang", "hi");
      expect(screen.getByRole("button", { name: "अपना बिज़नेस सेट करें" })).toHaveAttribute("lang", "hi");
    } finally { appLanguage.value = undefined; }
  });
});
