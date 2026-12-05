// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdResults } from "@/components/ad-results";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

// #3333: on a campaign, each ad with a picture can be shared from the phone (picture file + headline), or downloaded
// where the phone can't share files.
const h = vi.hoisted(() => ({ downloadBlob: vi.fn() }));
vi.mock("@/lib/download", () => ({ downloadBlob: h.downloadBlob }));

const IMAGE = "https://cdn.example/creatives/b1/g1/offer-ad.png";
const row = { adId: "1", name: "Ad 1", delivered: true, replaced: false, best: false, earlier: false, impressions: 100, results: 2, spend: 200, costPerResult: 100,
  creative: { headline: "Cut your power bill", imageUrl: IMAGE } };
const share = vi.fn();
const canShare = vi.fn();

async function openAds(wrap?: (node: React.ReactNode) => React.ReactNode) {
  const fetcher = vi.fn(async (url: string) => url.includes("/ads")
    ? Response.json({ ok: true, syncedAt: new Date().toISOString(), ads: [row] })
    : new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "content-type": "image/png" } }));
  vi.stubGlobal("fetch", fetcher);
  const node = <AdResults campaignId="c1" />;
  const view = render(<>{wrap ? wrap(node) : node}</>);
  const details = view.container.querySelector("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  return fetcher;
}

beforeEach(() => { vi.clearAllMocks(); });
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "canShare");
});
const phone = () => {
  Object.defineProperty(navigator, "share", { configurable: true, value: share });
  Object.defineProperty(navigator, "canShare", { configurable: true, value: canShare });
  canShare.mockReturnValue(true);
};
const button = (name = "Share to WhatsApp or Instagram") => screen.findByRole("button", { name });

describe("Share an ad from its campaign (#3333)", () => {
  it("opens the share sheet with the ad's picture file and headline", async () => {
    phone();
    share.mockResolvedValue(undefined);
    await openAds();
    await userEvent.setup().click(await button());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const data = share.mock.calls[0][0] as ShareData;
    expect(data.title).toBe("Cut your power bill");
    expect(data.text).toBe("Cut your power bill");
    expect(data.files?.[0]).toMatchObject({ name: "cut-your-power-bill.png", type: "image/png" });
    expect(h.downloadBlob).not.toHaveBeenCalled();
  });

  it("downloads the picture where the phone can't share files", async () => {
    await openAds();
    await userEvent.setup().click(await button());
    await waitFor(() => expect(h.downloadBlob).toHaveBeenCalledTimes(1));
    expect((h.downloadBlob.mock.calls[0][0] as File).name).toBe("cut-your-power-bill.png");
    expect(await screen.findByText(/Picture downloaded/)).toBeInTheDocument();
  });

  it("shows no error when the owner closes the share sheet", async () => {
    phone();
    share.mockRejectedValue(new DOMException("closed", "AbortError"));
    await openAds();
    await userEvent.setup().click(await button());
    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.body).not.toHaveTextContent("Couldn't prepare");
    expect(h.downloadBlob).not.toHaveBeenCalled();
  });

  it("has no Share on an ad without a picture", async () => {
    row.creative = { headline: "Cut your power bill", imageUrl: null as unknown as string };
    await openAds();
    await screen.findByText("Ad 1".replace("Ad 1", "Cut your power bill"));
    expect(screen.queryByRole("button", { name: /Share to WhatsApp/ })).toBeNull();
    row.creative = { headline: "Cut your power bill", imageUrl: IMAGE };
  });

  it("speaks Hindi in the owner's language, including the download result", async () => {
    await openAds(node => <NoticesProvider words={{ locale: "hi", messages: hi.notices } as never}>{node}</NoticesProvider>);
    await userEvent.setup().click(await button(hi.notices.studioTexts.share));
    expect(await screen.findByText(/तस्वीर डाउनलोड ह/)).toBeInTheDocument();
  });
});
