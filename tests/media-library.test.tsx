// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MediaLibrary } from "@/components/media-library";
import type { MediaView } from "@/lib/media/store";
import type { BrandAsset, CreativePreview } from "@/lib/types";

const photo = (over: Partial<MediaView> = {}): MediaView => ({
  id: "m1", kind: "image", durationMs: null, name: "Finished kitchen", tags: [], width: 1080, height: 1350, bytes: 400_000,
  fit: { level: "ready", ratio: "4:5", message: "Ready for Feed, Stories and Reels" },
  url: "https://example.com/m1.jpg", createdAt: "2026-10-29T10:00:00Z", ...over,
});
const video = (over: Partial<MediaView> = {}): MediaView => ({
  id: "v1", kind: "video", durationMs: 30_000, name: "Bridal reel", tags: [], width: 1080, height: 1920, bytes: 4_000_000,
  fit: { level: "ready", ratio: "9:16", message: "Ready for Feed, Stories and Reels" },
  url: "https://example.com/v1.mp4", createdAt: "2026-10-29T10:00:00Z", ...over,
});
const ad = { id: "c1", image_url: "https://example.com/a.jpg", headline: "Slash your power bill", angle: "savings", status: "approved" } as unknown as CreativePreview;
const biz = { id: "b1", vertical: "Interior design" };
const logo = { id: "a1", business_id: "b1", url: "https://example.com/logo.png", type: "logo", notes: null } as unknown as BrandAsset;

describe("<MediaLibrary> (#778 slice 3a)", () => {
  it("shows the CPO's empty state with one action when the owner has no photos yet", () => {
    render(<MediaLibrary business={biz} media={[]} creatives={[ad]} brandAssets={[]} />);
    expect(screen.getByText("No photos yet. Add your own work: finished jobs, your shop, your team.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add photos" }));
    expect(screen.getByRole("dialog", { name: "Add photos" })).toBeInTheDocument();
  });

  it("distinguishes a library load failure from a genuinely empty library", () => {
    render(<MediaLibrary business={biz} media={[]} creatives={[]} brandAssets={[]} mediaLoadError />);
    expect(screen.getByRole("alert")).toHaveTextContent("Your photos couldn't be loaded. Refresh and try again.");
    expect(screen.queryByText("No photos yet. Add your own work: finished jobs, your shop, your team.")).not.toBeInTheDocument();
  });

  it("lists own photos with their fit line, and the ads AdBrain made, under All", () => {
    render(<MediaLibrary business={biz} media={[photo()]} creatives={[ad]} brandAssets={[logo]} />);
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("img", { name: "Finished kitchen" })).toHaveAttribute("src", "https://example.com/m1.jpg");
    expect(screen.getByText("Ready for Feed, Stories and Reels")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Slash your power bill" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Logo" })).toBeInTheDocument();
    expect(screen.queryByText(/No photos yet/)).not.toBeInTheDocument();
  });

  it("filters by tab: Photos is the owner's own and Made by AdBrain is the ads", () => {
    render(<MediaLibrary business={biz} media={[photo()]} creatives={[ad]} brandAssets={[logo]} />);
    expect(screen.queryByRole("tab", { name: "Videos" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Photos" }));
    const photos = screen.getByRole("tabpanel");
    expect(within(photos).getByRole("img", { name: "Finished kitchen" })).toBeInTheDocument();
    expect(within(photos).getByRole("img", { name: "Logo" })).toBeInTheDocument();
    expect(within(photos).queryByRole("img", { name: "Slash your power bill" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Made by AdBrain" }));
    const made = screen.getByRole("tabpanel");
    expect(within(made).getByRole("img", { name: "Slash your power bill" })).toBeInTheDocument();
    expect(within(made).queryByRole("img", { name: "Finished kitchen" })).not.toBeInTheDocument();
  });

  it("a photo without a name is titled Photo, and a signed URL that failed shows no broken tile actions", () => {
    render(<MediaLibrary business={biz} media={[photo({ name: null, url: null })]} creatives={[]} brandAssets={[]} />);
    expect(screen.getByText("Photo")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download" })).not.toBeInTheDocument();
  });

  it("#1317: a prospect's sample ads keep no Download; the owner's own photos keep theirs", () => {
    render(<MediaLibrary business={biz} media={[photo()]} creatives={[ad]} brandAssets={[]} sample />);
    expect(screen.queryByRole("button", { name: "Download" })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: /^More for / }), { key: "Enter" });
    expect(screen.getByRole("menuitem", { name: "Download" })).toBeInTheDocument();
  });
});

describe("<MediaLibrary> Make ads from these (#780 slice 2a)", () => {
  const ids = ["a", "b", "c", "d"].map((x) => `${x.repeat(8)}-1111-4111-8111-111111111111`);
  const photos = ids.map((id, i) => photo({ id, name: `Photo ${i + 1}` }));

  it("picks up to 3 own photos and links Create with them, in the order picked", () => {
    render(<MediaLibrary business={biz} media={photos} creatives={[]} brandAssets={[]} />);
    expect(screen.queryByRole("link", { name: /Make ads from these/ })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick Photo 3" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick Photo 1" }));
    expect(screen.getByRole("link", { name: "Make ads from these (2)" })).toHaveAttribute("href", `/create?all=1&photos=${ids[2]},${ids[0]}`);
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick Photo 2" }));
    expect(screen.getByRole("checkbox", { name: "Pick Photo 4" })).toBeDisabled();
    expect(screen.getByText("Pick up to 3 photos at a time.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick Photo 3" }));
    expect(screen.getByRole("checkbox", { name: "Pick Photo 4" })).toBeEnabled();
    expect(screen.getByRole("link", { name: "Make ads from these (2)" })).toHaveAttribute("href", `/create?all=1&photos=${ids[0]},${ids[1]}`);
  });

  it("offers no pick on a sample library, a video, or a photo without its signed link", () => {
    const { unmount } = render(<MediaLibrary business={biz} media={photos} creatives={[]} brandAssets={[]} sample />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    unmount();
    render(<MediaLibrary business={biz} media={[video(), photo({ id: "m2", url: null })]} creatives={[]} brandAssets={[]} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("does not offer to pick a video without its signed link", () => {
    render(<MediaLibrary business={biz} media={[video({ url: null })]} creatives={[]} brandAssets={[]} videoEnabled />);
    fireEvent.click(screen.getByRole("tab", { name: "Videos" }));
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("shows ready videos in their tab and lets the owner select a mixed photo/video batch", () => {
    const clip = video({ id: "55555555-5555-4555-8555-555555555555" });
    const secondClip = video({ id: "77777777-7777-4777-8777-777777777777", name: "Tour reel" });
    const still = photo({ id: "66666666-6666-4666-8666-666666666666" });
    const extraStill = photo({ id: "88888888-8888-4888-8888-888888888888", name: "Bedroom" });
    render(<MediaLibrary business={biz} media={[still, clip, secondClip, extraStill]} creatives={[]} brandAssets={[]} videoEnabled />);

    fireEvent.click(screen.getByRole("tab", { name: "Videos" }));
    expect(screen.getByLabelText("Bridal reel")).toHaveAttribute("src", clip.url);
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick Bridal reel" }));
    expect(screen.getByRole("link", { name: "Make ads from these (1)" }))
      .toHaveAttribute("href", `/create?all=1&media=${clip.id}`);
    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick Finished kitchen" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick Tour reel" }));

    expect(screen.getByRole("checkbox", { name: "Pick Bedroom" })).toBeDisabled();
    expect(screen.getByText("Choose up to 3 photos and videos combined at a time.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Make ads from these (3)" }))
      .toHaveAttribute("href", `/create?all=1&media=${clip.id},${still.id},${secondClip.id}`);
  });

  it("drops a deleted photo from the pick", () => {
    const deps = { fetch: vi.fn(async () => new Response(null, { status: 204 })) as unknown as typeof fetch, uploadToSignedUrl: vi.fn() };
    render(<MediaLibrary business={biz} media={photos.slice(0, 1)} creatives={[]} brandAssets={[]} deps={deps} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick Photo 1" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "More for Photo 1" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(screen.queryByRole("link", { name: /Make ads from these/ })).toBeNull();
  });
});
