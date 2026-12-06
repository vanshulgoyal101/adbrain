// @vitest-environment jsdom
import { NoticesProvider } from "@/i18n/notices";
import hiMessages from "../messages/hi.json";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Studio } from "@/components/studio";
import type { Business, Creative } from "@/lib/types";
// #403 S6: the confirm dialog has its own tests (confirm-dialog.test.tsx); here window.confirm stands in for the owner's answer.
vi.mock("@/components/ui/confirm-dialog", () => ({
  useConfirm: () => [async (options: { title: string; description?: string }) => window.confirm([options.title, options.description].filter(Boolean).join(" ")), null],
}));

const h = vi.hoisted(() => ({
  setCreativeStatus: vi.fn(),
  deleteCreative: vi.fn(),
  updateCreativeCopy: vi.fn(),
  photos: [] as string[],
  downloadBlob: vi.fn(),
}));

vi.mock("@/app/(app)/studio/actions", () => ({
  setCreativeStatus: h.setCreativeStatus,
  deleteCreative: h.deleteCreative,
  updateCreativeCopy: h.updateCreativeCopy,
}));
vi.mock("@/lib/download", () => ({ downloadBlob: h.downloadBlob }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => {
    const query = {
      select: () => query,
      eq: () => query,
      order: () => query,
      limit: async () => ({ data: h.photos.map((url) => ({ url })), error: null }),
    };
    return { from: () => query };
  },
}));

const business = { id: "b1", name: "Solaride" } as unknown as Business;

const creative = (over: Partial<Creative> = {}): Creative =>
  ({
    id: "c1",
    business_id: "b1",
    brief: "monsoon offer",
    angle: "savings",
    image_url: "https://img.example/a.jpg",
    headline: "Cut your power bill",
    primary_text: "Two short lines.",
    cta: "Get Quote",
    status: "draft",
    ...over,
  }) as unknown as Creative;

const okJson = (body: unknown) => ({
  ok: true,
  json: async () => body,
  blob: async () => new Blob(["zip"]),
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  h.setCreativeStatus.mockResolvedValue({ ok: true });
  h.deleteCreative.mockResolvedValue({ ok: true });
  h.photos = [];
  global.fetch = vi
    .fn()
    .mockResolvedValue(okJson({ creatives: [] })) as unknown as typeof fetch;
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

describe("<Studio> generation", () => {
  it("marks the directly entered brief as user-authored evidence", async () => {
    render(<Studio business={business} initialCreatives={[]} />);
    const brief = `${"Describe the rooftop installation. ".repeat(18)}Our award-winning installers.`;
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), { target: { value: brief } });
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledOnce());
    const payload = JSON.parse(vi.mocked(global.fetch).mock.calls[0][1]!.body as string);
    expect(payload.sourceFacts).toEqual([brief]);
  });
  it("does not submit paid work when recovery identity cannot be persisted", async () => {
    const original = Storage.prototype.setItem;
    const storage = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (key.startsWith("adbrain:studio-generation:")) throw new Error("Storage blocked");
      original.call(this, key, value);
    });
    try {
      render(<Studio business={business} initialCreatives={[]} />);
      fireEvent.change(screen.getByLabelText(/what are we advertising/i), { target: { value: "Solar installation" } });
      fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));
      expect(await screen.findByRole("alert")).toHaveTextContent("so no ads were started");
      expect(global.fetch).not.toHaveBeenCalled();
    } finally { storage.mockRestore(); }
  });

  it("holds a synchronous submit guard while the response is pending", async () => {
    let finish!: (value: unknown) => void;
    global.fetch = vi.fn().mockReturnValue(new Promise(resolve => { finish = resolve; }));
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), { target: { value: "Solar installation" } });
    const form = screen.getByRole("button", { name: /generate ads/i }).closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(global.fetch).toHaveBeenCalledOnce();
    finish(okJson({ creatives: [creative()] }));
    expect(await screen.findByRole("heading", { name: "Cut your power bill" })).toBeInTheDocument();
  });

  it("uses an existing business generation identity written by another tab", async () => {
    render(<Studio business={business} initialCreatives={[]} />);
    const intent = { generationId: "11111111-1111-4111-8111-111111111111", count: 3 };
    localStorage.setItem("adbrain:studio-generation:b1", JSON.stringify(intent));
    global.fetch = vi.fn().mockResolvedValue(okJson({ status: "complete", creatives: [creative(), creative({ id: "c2" }), creative({ id: "c3" })] }));
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledOnce());
    expect(vi.mocked(global.fetch).mock.calls[0][0]).toContain(`generationId=${intent.generationId}`);
    expect(vi.mocked(global.fetch).mock.calls[0][1]?.method).not.toBe("POST");
    await waitFor(() => expect(localStorage.getItem("adbrain:studio-generation:b1")).toBeNull());
  });

  it("clears a never-admitted identity without launching a paid retry", async () => {
    localStorage.setItem("adbrain:studio-generation:b1", JSON.stringify({ generationId: "11111111-1111-4111-8111-111111111111", count: 3 }));
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({ error: "Generation not found." }) });
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.click(await screen.findByRole("button", { name: /check saved results/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nothing was started");
    expect(localStorage.getItem("adbrain:studio-generation:b1")).toBeNull();
    expect(vi.mocked(global.fetch).mock.calls.map(([, init]) => init?.method ?? "GET")).toEqual(["GET"]);
  });

  it("keeps an unresolved identity and does not reissue paid work", async () => {
    const intent = { generationId: "11111111-1111-4111-8111-111111111111", count: 3 };
    localStorage.setItem("adbrain:studio-generation:b1", JSON.stringify(intent));
    global.fetch = vi.fn().mockResolvedValue(okJson({ status: "unresolved", creatives: [creative()] }));
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.click(await screen.findByRole("button", { name: /check saved results/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("still checking");
    expect(localStorage.getItem("adbrain:studio-generation:b1")).toBe(JSON.stringify(intent));
    expect(vi.mocked(global.fetch).mock.calls.map(([, init]) => init?.method ?? "GET")).toEqual(["GET"]);
  });

  it.each(["POST completion", "POST rejection", "GET recovery"])("preserves a newer pending identity after late %s", async (outcome) => {
    let finishFirst!: (value: unknown) => void;
    let finishSecond!: (value: unknown) => void;
    const saved = [creative(), creative({ id: "c2" }), creative({ id: "c3" })];
    const fetchMock = vi.fn();
    if (outcome === "GET recovery") fetchMock.mockRejectedValueOnce(new Error("Lost POST response"));
    fetchMock
      .mockReturnValueOnce(new Promise(resolve => { finishFirst = resolve; }))
      .mockResolvedValueOnce(okJson({ status: "complete", creatives: saved }))
      .mockReturnValueOnce(new Promise(resolve => { finishSecond = resolve; }));
    global.fetch = fetchMock;
    const first = render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.change(within(first.container).getByLabelText(/what are we advertising/i), { target: { value: "First offer" } });
    fireEvent.click(within(first.container).getByRole("button", { name: /generate ads/i }));
    const firstIntent = JSON.parse(localStorage.getItem("adbrain:studio-generation:b1")!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(outcome === "GET recovery" ? 2 : 1));

    const second = render(<Studio business={business} initialCreatives={[]} />);
    const recoverButton = within(second.container).getByRole("button", { name: /check saved results/i });
    const secondForm = recoverButton.closest("form")!;
    fireEvent.click(recoverButton);
    await waitFor(() => expect(localStorage.getItem("adbrain:studio-generation:b1")).toBeNull());
    fireEvent.change(secondForm.querySelector("textarea")!, { target: { value: "Second offer" } });
    fireEvent.submit(secondForm);
    const secondIntent = JSON.parse(localStorage.getItem("adbrain:studio-generation:b1")!);
    expect(secondIntent.generationId).not.toBe(firstIntent.generationId);
    expect(fetchMock.mock.calls.map(([, init]) => init?.method ?? "GET")).toEqual(
      outcome === "GET recovery" ? ["POST", "GET", "GET", "POST"] : ["POST", "GET", "POST"],
    );

    try {
      await act(async () => {
        finishFirst(outcome === "POST rejection"
          ? { ok: false, status: 400, json: async () => ({ error: "Rejected first request" }) }
          : okJson({ status: "complete", creatives: saved }));
      });
      expect(JSON.parse(localStorage.getItem("adbrain:studio-generation:b1")!)).toEqual(secondIntent);
    } finally {
      await act(async () => { finishSecond(okJson({ creatives: saved })); });
    }
    expect(localStorage.getItem("adbrain:studio-generation:b1")).toBeNull();
  });

  it.each(["getItem", "removeItem"] as const)("retains recovery identity when cleanup %s fails", async (operation) => {
    let finish!: (value: unknown) => void;
    const saved = [creative(), creative({ id: "c2" }), creative({ id: "c3" })];
    const fetchMock = vi.fn()
      .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
      .mockResolvedValue(okJson({ status: "complete", creatives: saved }));
    global.fetch = fetchMock;
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), { target: { value: "Solar installation" } });
    const button = screen.getByRole("button", { name: /generate ads/i });
    const form = button.closest("form")!;
    fireEvent.click(button);
    const stored = localStorage.getItem("adbrain:studio-generation:b1");
    const failure = vi.spyOn(Storage.prototype, operation).mockImplementation(() => { throw new Error("Storage unavailable"); });
    try {
      await act(async () => { finish(okJson({ creatives: saved })); });
      expect(form).toHaveTextContent(/check saved results/i);
      expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
    } finally { failure.mockRestore(); }
    expect(localStorage.getItem("adbrain:studio-generation:b1")).toBe(stored);
  });

  it("persists generation identity before POST and reconciles a lost response without another POST", async () => {
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const payload = JSON.parse(init.body as string);
        expect(payload.generationId).toMatch(/^[0-9a-f-]{36}$/i);
        expect(JSON.parse(localStorage.getItem("adbrain:studio-generation:b1")!)).toMatchObject({ generationId: payload.generationId, count: 3 });
        throw new Error("Lost response after save");
      }
      return okJson({ status: "partial", creatives: [creative()] });
    });
    global.fetch = fetchMock;
    const view = render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), { target: { value: "Solar installation" } });
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));
    expect(await screen.findByRole("heading", { name: "Cut your power bill" })).toBeInTheDocument();
    view.unmount();
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.click(await screen.findByRole("button", { name: /check saved results/i }));
    expect(await screen.findByRole("heading", { name: "Cut your power bill" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
  });

  it("shows the saved description in the card and enlarged preview", async () => {
    render(<Studio business={business} initialCreatives={[creative({ generation: { concept: { description: "Discuss your rooftop plans." } } })]} />);
    expect(screen.getByText(/Discuss your rooftop plans/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Preview Cut your power bill" }));
    expect(within(await screen.findByRole("dialog")).getByText("Discuss your rooftop plans.")).toBeInTheDocument();
  });

  it("loads the 960 px thumbnail in the card, falls back to the original once, and keeps the original in the preview (#230)", async () => {
    const original = "https://abc.supabase.co/storage/v1/object/public/creatives/b1/c1/originals-v1/ad.png";
    const thumbnail = "https://abc.supabase.co/storage/v1/object/public/creatives/b1/c1/thumbnails-v1/ad.webp";
    render(<Studio business={business} initialCreatives={[creative({ image_url: original })]} />);
    const card = screen.getAllByRole("img", { name: "Cut your power bill" }).find(img => img.getAttribute("src") === thumbnail);
    expect(card).toBeDefined();
    fireEvent.error(card!);
    expect(card!.getAttribute("src")).toBe(original);
    expect(screen.queryByText("Image unavailable")).not.toBeInTheDocument();
    fireEvent.error(card!);
    expect(await screen.findByText("Image unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Preview Cut your power bill" }));
    expect(within(await screen.findByRole("dialog")).getByRole("img", { name: "Cut your power bill" })).toHaveAttribute("src", original);
  });

  // #847: the internal angle name isn't shown, and nothing sits over the picture's logo edge (#367).
  it("shows no angle tag and keeps the picture clear", () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);
    expect(screen.queryByText("savings")).toBeNull();
    const picture = screen.getAllByRole("img", { name: "Cut your power bill" })[0].closest(".aspect-square")!;
    expect(picture.querySelector(".absolute.top-2, .absolute.left-2, .absolute.right-2")).toBeNull();
  });

  it("keeps successful creatives visible and reports a partial batch failure", async () => {
    global.fetch = vi.fn().mockResolvedValue(okJson({ creatives: [creative()], failures: [{ angle: "Trust", error: "Image unavailable" }] }));
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), { target: { value: "Solar installation" } });
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("1 ads saved; 1 couldn't be made");
    expect(screen.getByRole("heading", { name: "Cut your power bill" })).toBeInTheDocument();
  });
  it("refuses to generate without a brief", async () => {
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));
    expect(
      await screen.findByText("Describe what you want to advertise."),
    ).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("sends the brief, variant count and language", async () => {
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), {
      target: { value: "Diwali offer in Jaipur" },
    });
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledOnce());
    const [url, init] = (global.fetch as unknown as ReturnType<typeof vi.fn>)
      .mock.calls[0];
    expect(url).toBe("/api/creatives/generate");
    expect(JSON.parse((init as RequestInit).body as string)).toMatchObject({
      businessId: "b1",
      brief: "Diwali offer in Jaipur",
    });
  });

  it("prepends newly generated creatives", async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue(
        okJson({
          creatives: [creative({ id: "new", headline: "Fresh headline" })],
        }),
      ) as unknown as typeof fetch;

    render(<Studio business={business} initialCreatives={[creative()]} />);
    fireEvent.click(screen.getByText("Make more ads"));
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), {
      target: { value: "x" },
    });
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));

    expect(
      await screen.findByRole("heading", { name: "Fresh headline" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Cut your power bill")).toBeInTheDocument();
  });

  it("surfaces the server's reason for a failed generation", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "No LLM API keys configured." }),
    }) as unknown as typeof fetch;

    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), {
      target: { value: "x" },
    });
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));

    expect(
      await screen.findByText("No LLM API keys configured."),
    ).toBeInTheDocument();
  });

  it("handles a dropped connection", async () => {
    global.fetch = vi
      .fn()
      .mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[]} />);
    fireEvent.change(screen.getByLabelText(/what are we advertising/i), {
      target: { value: "x" },
    });
    fireEvent.click(screen.getByRole("button", { name: /generate ads/i }));

    expect(
      await screen.findByText(/check your connection/i),
    ).toBeInTheDocument();
  });
});

describe("<Studio> approval", () => {
  it("approves a draft and reflects it immediately", async () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);
    fireEvent.click(screen.getByRole("button", { name: /^approve$/i }));

    await waitFor(() =>
      expect(h.setCreativeStatus).toHaveBeenCalledWith("c1", "approved"),
    );
    expect(
      await screen.findByRole("button", { name: /unapprove/i }),
    ).toBeInTheDocument();
  });

  it("unapproves an approved creative", async () => {
    render(
      <Studio
        business={business}
        initialCreatives={[creative({ status: "approved" })]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /unapprove/i }));
    await waitFor(() =>
      expect(h.setCreativeStatus).toHaveBeenCalledWith("c1", "draft"),
    );
  });
});

describe("<Studio> creative preview", () => {
  it("uses the smaller versioned image on the board and in the selected card; the enlarged preview keeps the original (#230)", () => {
    const original = "https://cdn.example/storage/v1/object/public/creatives/b1/group/originals-v1/ad.jpg";
    render(<Studio business={business} initialCreatives={[creative({ image_url: original })]} />);
    fireEvent.load(screen.getByRole("img", { name: "Cut your power bill" }));

    const boardImage = screen.getByRole("button", { name: /^Cut your power bill/ }).querySelector("img");
    expect(boardImage)
      .toHaveAttribute("src", "https://cdn.example/storage/v1/object/public/creatives/b1/group/thumbnails-v1/ad.webp");
    expect(screen.getByRole("img", { name: "Cut your power bill" }))
      .toHaveAttribute("src", "https://cdn.example/storage/v1/object/public/creatives/b1/group/thumbnails-v1/ad.webp");
    fireEvent.error(boardImage!);
    expect(boardImage).toHaveAttribute("src", original);
  });

  it("fetches the selected image first and board thumbnails lazily at low priority (#360)", () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);

    expect(screen.getByRole("img", { name: "Cut your power bill" })).toHaveAttribute("fetchpriority", "high");
    expect(screen.getByRole("img", { name: "Cut your power bill" })).toHaveAttribute("loading", "eager");
    const tile = () => screen.getByRole("button", { name: /^Cut your power bill/ }).querySelector("img");
    expect(tile()).toBeNull();
    fireEvent.load(screen.getByRole("img", { name: "Cut your power bill" }));
    const thumbnail = screen.getByRole("button", { name: /^Cut your power bill/ }).querySelector("img");
    expect(thumbnail).toHaveAttribute("loading", "lazy");
    expect(thumbnail).toHaveAttribute("fetchpriority", "low");
  });

  it("never hides the selected picture while it loads, so it paints before the page's JS runs (#360)", () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);
    const hero = screen.getByRole("img", { name: "Cut your power bill" });
    expect(hero.className).not.toMatch(/opacity-0/);
    expect(document.querySelector(".animate-pulse")).not.toBeNull();
    fireEvent.load(hero);
    expect(document.querySelector(".animate-pulse")).toBeNull();
  });

  it("shows board tiles after 2.5 s even if the selected image never loads (#360)", () => {
    vi.useFakeTimers();
    try {
      render(<Studio business={business} initialCreatives={[creative()]} />);
      const tile = () => screen.getByRole("button", { name: /^Cut your power bill/ }).querySelector("img");
      expect(tile()).toBeNull();
      act(() => { vi.advanceTimersByTime(2_500); });
      expect(tile()).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows placement context and closes with Escape", () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Preview Cut your power bill" }),
    );

    expect(
      screen.getByRole("dialog", { name: "Review before approval" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Meta feed preview")).toBeInTheDocument();
    expect(screen.getByText("Solaride")).toBeInTheDocument();
    expect(screen.getByText("Facebook and Instagram feed")).toBeInTheDocument();

    // A key press goes to the focused element (inside the dialog), not to window.
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("<Studio> deletion", () => {
  it("confirms before deleting and then removes the card", async () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);
    fireEvent.click(screen.getByRole("button", { name: /delete ad/i }));

    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => expect(h.deleteCreative).toHaveBeenCalledWith("c1"));
    await waitFor(() =>
      expect(screen.queryByText("Cut your power bill")).toBeNull(),
    );
  });

  it("keeps the creative when the owner cancels", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<Studio business={business} initialCreatives={[creative()]} />);
    fireEvent.click(screen.getByRole("button", { name: /delete ad/i }));
    expect(h.deleteCreative).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: "Cut your power bill" }),
    ).toBeInTheDocument();
  });
});

describe("<Studio> regenerate", () => {
  it("replaces a single variant in place", async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue(
        okJson({
          creative: creative({ id: "c1", headline: "Regenerated line" }),
        }),
      ) as unknown as typeof fetch;

    render(<Studio business={business} initialCreatives={[creative()]} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Regenerate whole ad" }),
    );
    expect(global.fetch).not.toHaveBeenCalledWith(
      "/api/creatives/c1/regenerate",
      expect.anything(),
    );
    const ask = screen.getByRole("alertdialog", { name: /regenerate the whole ad/i });
    expect(ask).toHaveTextContent(
      "Regenerate the whole ad? This replaces the image and all the text. To change only part of it, use Edit.",
    );
    fireEvent.click(within(ask).getByRole("button", { name: "Regenerate" }));

    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/creatives/c1/regenerate",
        expect.objectContaining({ method: "POST" }),
      ),
    );
    expect((await screen.findAllByText("Regenerated line")).length).toBeGreaterThan(0);
  });

  it("Cancel keeps the ad exactly as it was and sends nothing (#282)", () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Regenerate whole ad" }),
    );
    const ask = screen.getByRole("alertdialog");
    fireEvent.click(within(ask).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalledWith(
      "/api/creatives/c1/regenerate",
      expect.anything(),
    );
    expect(window.confirm).not.toHaveBeenCalled();
    expect(screen.getAllByText("Cut your power bill").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Two short lines.").length).toBeGreaterThan(0);
  });

  it("keeps Regenerate out of the Approve row (#282)", () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);
    const approve = screen.getByRole("button", { name: /^approve$/i });
    const regen = screen.getByRole("button", { name: "Regenerate whole ad" });
    expect(approve.parentElement).not.toContainElement(regen);
  });

  it("reports a regeneration failure on the card", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "Rate limited." }),
    }) as unknown as typeof fetch;

    render(<Studio business={business} initialCreatives={[creative()]} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Regenerate whole ad" }),
    );
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Regenerate" }),
    );
    expect(await screen.findByText("Rate limited.")).toBeInTheDocument();
  });
});

describe("<Studio> edit text (#280)", () => {
  const edited = { headline: "Solar that pays for itself", primary_text: "Two short lines.", cta: "Book Now", generation: { concept: { description: "Rooftop solar for Jaipur homes" } } };

  it("edits the words in place without the AI and keeps an approved ad approved", async () => {
    const user = userEvent.setup();
    h.updateCreativeCopy.mockResolvedValue({ ok: true, warnings: [], creative: edited });
    render(<Studio business={business} initialCreatives={[creative({ status: "approved" })]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const form = screen.getByRole("form", { name: "Edit ad text" });
    expect(within(form).getByLabelText("Headline")).toHaveValue("Cut your power bill");
    expect(within(form).getByLabelText("Main text")).toHaveValue("Two short lines.");
    expect(within(form).getByLabelText("Button")).toHaveValue("Get Quote");
    await user.clear(within(form).getByLabelText("Headline"));
    await user.type(within(form).getByLabelText("Headline"), "Solar that pays for itself");
    await user.type(within(form).getByLabelText("Description"), "Rooftop solar for Jaipur homes");
    await user.selectOptions(within(form).getByLabelText("Button"), "Book Now");
    await user.click(within(form).getByRole("button", { name: "Save" }));

    expect(h.updateCreativeCopy).toHaveBeenCalledWith("c1", {
      headline: "Solar that pays for itself",
      primary_text: "Two short lines.",
      description: "Rooftop solar for Jaipur homes",
      cta: "Book Now",
    });
    expect(global.fetch).not.toHaveBeenCalledWith("/api/creatives/c1/regenerate", expect.anything());
    await waitFor(() => expect(screen.queryByRole("form", { name: "Edit ad text" })).not.toBeInTheDocument());
    expect(screen.getAllByText("Solar that pays for itself").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Rooftop solar for Jaipur homes").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Approved").length).toBeGreaterThan(0);
    expect(screen.getByText("Saved.")).toBeInTheDocument();
  });

  it("shows fact-check warnings and the live-on-Meta note after saving", async () => {
    const user = userEvent.setup();
    h.updateCreativeCopy.mockResolvedValue({
      ok: true,
      warnings: ["\"20%\" isn't in your Brand. Check it's true, or add it to your Brand's offers."],
      liveNotice: "This ad is live on Meta; your edit applies to new campaigns.",
      creative: { ...edited, headline: "20% off solar" },
    });
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/"20%" isn't in your Brand/)).toBeInTheDocument();
    expect(screen.getByText("This ad is live on Meta; your edit applies to new campaigns.")).toBeInTheDocument();
  });

  it("drops the save notes once the whole ad is regenerated", async () => {
    const user = userEvent.setup();
    h.updateCreativeCopy.mockResolvedValue({ ok: true, warnings: ["\"free\" isn't in your Brand."], creative: edited });
    global.fetch = vi.fn().mockResolvedValue(okJson({ creative: creative({ headline: "Fresh AI line" }) })) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/"free" isn't in your Brand/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Regenerate whole ad" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Regenerate" }));
    expect((await screen.findAllByText("Fresh AI line")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/"free" isn't in your Brand/)).not.toBeInTheDocument();
  });

  it("Cancel keeps the ad and saves nothing; a server refusal keeps the form open", async () => {
    const user = userEvent.setup();
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.type(screen.getByLabelText("Headline"), " now");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(h.updateCreativeCopy).not.toHaveBeenCalled();
    expect(screen.getAllByText("Cut your power bill").length).toBeGreaterThan(0);

    h.updateCreativeCopy.mockResolvedValue({ ok: false, error: "Headline must be 40 characters or fewer." });
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Headline must be 40 characters or fewer.")).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Edit ad text" })).toBeInTheDocument();
  });
});

describe("<Studio> owner screens show owner data only (#403)", () => {
  const receipt = { format: "portrait", composition: "overlay", textModels: [{ provider: "openrouter", model: "anthropic/claude-haiku-5.5" }],
    image: { provider: "openrouter-image", model: "gpt-image", estimatedCostUsd: 0.04 }, concept: { rationale: "Leads with savings." } };
  it("hides model names and costs from owners", () => {
    render(<Studio business={business} initialCreatives={[creative({ generation: receipt as never })]} />);
    expect(screen.queryByText("Generation details")).toBeNull();
    expect(screen.queryByText(/claude-haiku/)).toBeNull();
  });
  it("shows them to operators", () => {
    render(<Studio business={business} initialCreatives={[creative({ generation: receipt as never })]} showInternals />);
    expect(screen.getByText("Generation details")).toBeInTheDocument();
  });
});

describe("<Studio> live text preview while editing (#387)", () => {
  it("shows each keystroke in the card at once, marks it unsaved, and Cancel puts the saved ad back", async () => {
    const user = userEvent.setup();
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.queryByText("Preview · unsaved changes")).toBeNull();
    await user.clear(screen.getByLabelText("Headline"));
    await user.type(screen.getByLabelText("Headline"), "Solar in 7 days");
    await user.selectOptions(screen.getByLabelText("Button"), "Call Now");
    expect(screen.getByRole("heading", { name: "Solar in 7 days" })).toBeInTheDocument();
    expect(screen.getByText("Button: Call Now")).toBeInTheDocument();
    expect(screen.getByText("Preview · unsaved changes")).toBeInTheDocument();
    expect(h.updateCreativeCopy).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("heading", { name: "Solar in 7 days" })).toBeNull();
    expect(screen.getAllByText("Cut your power bill").length).toBeGreaterThan(0);
    expect(screen.queryByText("Preview · unsaved changes")).toBeNull();
  });

  it("keeps the edited words after Save and drops the unsaved marker", async () => {
    const user = userEvent.setup();
    h.updateCreativeCopy.mockResolvedValue({ ok: true, warnings: [], creative: { headline: "Solar in 7 days", primary_text: "Two short lines.", cta: "Get Quote", generation: null } });
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.clear(screen.getByLabelText("Headline"));
    await user.type(screen.getByLabelText("Headline"), "Solar in 7 days");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("form", { name: "Edit ad text" })).toBeNull());
    expect(screen.getAllByText("Solar in 7 days").length).toBeGreaterThan(0);
    expect(screen.queryByText("Preview · unsaved changes")).toBeNull();
  });
});

describe("<Studio> live picture preview while editing (#387)", () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 360 });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 360 });
  });
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
    Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
  });

  it("draws new words on the picture at once, then swaps in the server render, and saves nothing", async () => {
    const user = userEvent.setup();
    const photo = "https://cdn.example/creatives/b1/g1/offer-photo.png";
    global.fetch = vi.fn().mockResolvedValue(okJson({ previewUrl: "data:image/webp;base64,UklGRg==" })) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative({ generation: { photoUrl: photo } as never })]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Words on picture" }));
    await user.clear(screen.getByLabelText("Headline on picture"));
    await user.type(screen.getByLabelText("Headline on picture"), "Diwali offer");

    const live = screen.getAllByRole("img", { name: "Preview of the edited picture" })[0];
    expect(live).toHaveTextContent("Diwali offer");
    expect(live.querySelector(`img[src="${photo}"]`)).not.toBeNull();
    expect(screen.getByText("Preview · unsaved changes")).toBeInTheDocument();

    await waitFor(() => expect(screen.getAllByRole("img", { name: "Preview of the edited picture" })[0]).toHaveAttribute("src", "data:image/webp;base64,UklGRg=="), { timeout: 3000 });
    const previews = (global.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.filter(([url]) => url === "/api/creatives/c1/picture");
    expect(previews.length).toBeGreaterThan(0);
    for (const [, init] of previews) expect(JSON.parse(String(init.body))).toMatchObject({ preview: true });
    expect(JSON.parse(String(previews.at(-1)![1].body))).toMatchObject({ headline: "Diwali offer" });

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryAllByRole("img", { name: "Preview of the edited picture" })).toHaveLength(0);
    expect(screen.queryByText("Preview · unsaved changes")).toBeNull();
  });

  it("keeps a small copy of the live picture beside the form, since the card's picture scrolls away on a phone", async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockReturnValue(new Promise(() => {})) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Words on picture" }));
    expect(screen.queryByTestId("phone-picture-preview")).toBeNull();
    await user.type(screen.getByLabelText("Headline on picture"), "!");
    expect(screen.getByTestId("phone-picture-preview")).toHaveTextContent("Cut your power bill!");
    expect(screen.getAllByRole("img", { name: "Preview of the edited picture" })).toHaveLength(2);
    await user.click(screen.getByRole("tab", { name: "Ad text" }));
    expect(screen.queryByTestId("phone-picture-preview")).toBeNull();
  });

  // #1901 item 3 (CPO words): the swap offers the owner's photos first, then an AI picture; neither re-writes the words.
  it("does not focus the AI description when opening the background choices", async () => {
    const user = userEvent.setup();
    h.photos = ["https://cdn.example/brand-assets/b1/roof.jpg"];
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Background" }));
    expect(await screen.findByPlaceholderText("e.g. Rooftop at sunset with solar panels")).not.toHaveFocus();
    expect(screen.getByRole("group", { name: "Use another photo" })).toBeVisible();
  });

  it("offers 'Use another photo' first, then 'Or describe an AI picture'", async () => {
    const user = userEvent.setup();
    h.photos = ["https://cdn.example/brand-assets/b1/roof.jpg"];
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Background" }));
    const photos = await screen.findByRole("group", { name: "Use another photo" });
    const ai = screen.getByLabelText("Or describe an AI picture");
    expect(photos.compareDocumentPosition(ai) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("form", { name: "Change the picture" })).toHaveTextContent("Your text and the words on the picture stay.");
  });

  it("shows a picked Brand photo behind the same words at once", async () => {
    const user = userEvent.setup();
    h.photos = ["https://cdn.example/brand-assets/b1/roof.jpg"];
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Background" }));
    await user.click(await screen.findByRole("button", { name: "Your photo 1" }));
    const live = screen.getAllByRole("img", { name: "Preview of the edited picture" })[0];
    expect(live.querySelector('img[src="https://cdn.example/brand-assets/b1/roof.jpg"]')).not.toBeNull();
    expect(live).toHaveTextContent("Cut your power bill");
    await user.click(screen.getByRole("button", { name: "Pick another photo" }));
    expect(screen.queryAllByRole("img", { name: "Preview of the edited picture" })).toHaveLength(0);
    expect(screen.getByRole("group", { name: "Use another photo" })).toBeVisible();
  });
});

describe("<Studio> edit words on the picture (#280)", () => {
  it("redraws the picture with new words, no AI, and keeps the ad approved", async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue(okJson({
      creative: creative({ status: "approved", image_url: "https://img.example/redrawn.png" }),
    })) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative({ status: "approved" })]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Words on picture" }));
    const form = screen.getByRole("form", { name: "Edit words on the picture" });
    expect(within(form).getByLabelText("Headline on picture")).toHaveValue("Cut your power bill");
    expect(within(form).getByLabelText("Button on picture")).toHaveValue("Get Quote");
    await user.clear(within(form).getByLabelText("Headline on picture"));
    await user.type(within(form).getByLabelText("Headline on picture"), "Diwali: free site visit");
    await user.type(within(form).getByLabelText("Phone"), "+91 98290 12345");
    await user.click(within(form).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/api/creatives/c1/picture", expect.objectContaining({ method: "POST" })));
    const [, init] = (global.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([url]) => url === "/api/creatives/c1/picture")!;
    expect(JSON.parse(String(init.body))).toEqual({ headline: "Diwali: free site visit", subhead: "Two short lines.", phone: "+91 98290 12345", ctaLabel: "Get Quote", showCta: true });
    expect(global.fetch).not.toHaveBeenCalledWith("/api/creatives/c1/regenerate", expect.anything());
    await waitFor(() => expect(screen.queryByRole("form", { name: "Edit words on the picture" })).not.toBeInTheDocument());
    expect(document.querySelector('img[src*="redrawn"]')).not.toBeNull();
    expect(screen.getAllByText("Approved").length).toBeGreaterThan(0);
    expect(screen.getByText("Saved.")).toBeInTheDocument();
  });

  it("locks the tabs while the picture is being redrawn", async () => {
    const user = userEvent.setup();
    let finish: (value: unknown) => void = () => {};
    global.fetch = vi.fn().mockReturnValue(new Promise((resolve) => { finish = resolve; })) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Words on picture" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Redrawing…" })).toBeDisabled();
    expect(screen.getByRole("tab", { name: "Ad text" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await act(async () => finish(okJson({ creative: creative({ image_url: "https://img.example/redrawn.png" }) })));
    await waitFor(() => expect(screen.queryByRole("tab", { name: "Ad text" })).not.toBeInTheDocument());
  });

  it("keeps the form open and explains when the background can't be found", async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "We couldn't find this ad's original background, so its words can't be redrawn. Regenerate the whole ad instead.", code: "no_background" }),
    }) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Words on picture" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/couldn't find this ad's original background/)).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Edit words on the picture" })).toBeInTheDocument();
    expect(document.querySelector('img[src*="img.example/a"]')).not.toBeNull();
  });
});

describe("<Studio> change only the background (#280)", () => {
  it("sends the owner's description, swaps in the new picture and keeps the words and approval", async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue(okJson({
      creative: creative({ status: "approved", image_url: "https://img.example/new-background.png" }),
    })) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative({ status: "approved" })]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Background" }));
    const form = screen.getByRole("form", { name: "Change the picture" });
    expect(within(form).getByRole("button", { name: "Make background" })).toBeDisabled();
    expect(within(form).getByText(/uses one AI\s+image, like Regenerate/)).toBeInTheDocument();
    await user.type(within(form).getByLabelText("Or describe an AI picture"), "Rooftop at sunset");
    await user.click(within(form).getByRole("button", { name: "Make background" }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/api/creatives/c1/background", expect.objectContaining({ method: "POST" })));
    const [, init] = (global.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([url]) => url === "/api/creatives/c1/background")!;
    expect(JSON.parse(String(init.body))).toEqual({ instruction: "Rooftop at sunset" });
    expect(global.fetch).not.toHaveBeenCalledWith("/api/creatives/c1/regenerate", expect.anything());
    await waitFor(() => expect(document.querySelector('img[src*="new-background"]')).not.toBeNull());
    expect(screen.getAllByText("Cut your power bill").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Approved").length).toBeGreaterThan(0);
  });

  it("puts one of the owner's Brand photos behind the words, with no AI", async () => {
    const user = userEvent.setup();
    h.photos = ["https://cdn.example/brand-assets/b1/front-desk.jpg", "https://cdn.example/brand-assets/b1/roof.jpg"];
    global.fetch = vi.fn().mockResolvedValue(okJson({ creative: creative({ image_url: "https://img.example/with-photo.png" }) })) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Background" }));
    await user.click(await within(screen.getByRole("form", { name: "Change the picture" })).findByRole("button", { name: "Your photo 2" }));
    // #1904: the fit is checked before anything renders; filling the frame is the default.
    const form = screen.getByRole("form", { name: "Check how your photo fits" });
    const fill = within(form).getByRole("button", { name: "Fill the frame" });
    const whole = within(form).getByRole("button", { name: "Show whole photo" });
    expect(fill).toHaveAttribute("aria-pressed", "true");
    expect(form).toHaveTextContent("Faces and the main subject are kept.");
    expect(form).toHaveTextContent("Something important cut off? Show the whole photo.");
    const preview = within(form).getByRole("img", { name: "Your photo in the ad's frame" });
    const photo = encodeURIComponent("https://cdn.example/brand-assets/b1/roof.jpg");
    expect(preview).toHaveAttribute("src", `/api/creatives/c1/photo-fit?photo=${photo}&fit=attention&shape=ad`);
    expect(form).toHaveTextContent("4:5");
    expect(form).toHaveTextContent("Square (1:1) version");
    await user.click(whole);
    expect(whole).toHaveAttribute("aria-pressed", "true");
    expect(fill).toHaveAttribute("aria-pressed", "false");
    expect(within(form).getByRole("img", { name: "Your photo in the ad's frame" })).toHaveAttribute("src", `/api/creatives/c1/photo-fit?photo=${photo}&fit=blur&shape=ad`);
    expect(form).toHaveTextContent("The whole photo, with soft edges to fill the frame.");
    expect(form).toHaveTextContent("Best for group photos and wide shots.");
    expect(global.fetch).not.toHaveBeenCalled();
    await user.click(within(form).getByRole("button", { name: "Use this photo" }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/api/creatives/c1/background", expect.objectContaining({ method: "POST" })));
    const [, init] = (global.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find(([url]) => url === "/api/creatives/c1/background")!;
    expect(JSON.parse(String(init.body))).toEqual({ photoUrl: "https://cdn.example/brand-assets/b1/roof.jpg", fit: "blur" });
    await waitFor(() => expect(document.querySelector('img[src*="with-photo"]')).not.toBeNull());
  });

  it("shows the server's reason and keeps the form when the image can't be made", async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "Couldn't make a new background this time. Your ad is unchanged; try again." }) }) as unknown as typeof fetch;
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("tab", { name: "Background" }));
    await user.type(screen.getByLabelText("Or describe an AI picture"), "Rooftop at sunset");
    await user.click(screen.getByRole("button", { name: "Make background" }));
    expect(await screen.findByText(/Your ad is unchanged; try again/)).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Change the picture" })).toBeInTheDocument();
  });
});

describe("<Studio> export", () => {
  it("is disabled until something is approved", () => {
    render(<Studio business={business} initialCreatives={[creative()]} />);
    expect(
      screen.getByRole("button", { name: /export approved/i }),
    ).toBeDisabled();
  });

  it("counts the approved creatives", () => {
    render(
      <Studio
        business={business}
        initialCreatives={[
          creative({ status: "approved" }),
          creative({ id: "c2" }),
        ]}
      />,
    );
    expect(
      screen.getByRole("button", { name: /export approved \(1\)/i }),
    ).toBeEnabled();
  });

  it("downloads a zip of only the approved creatives", async () => {
    render(
      <Studio
        business={business}
        initialCreatives={[creative({ status: "approved" })]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /export approved/i }));

    await waitFor(() => expect(h.downloadBlob).toHaveBeenCalledOnce());
    const [, init] = (global.fetch as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0];
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({
      creativeIds: ["c1"],
    });
    expect(h.downloadBlob.mock.calls[0][1]).toBe("adbrain-ad-pack.zip");
    expect(await screen.findByText("Ad pack downloaded.")).toBeInTheDocument();
  });

  it("reports an export failure", async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue({
        ok: false,
        json: async () => ({}),
      }) as unknown as typeof fetch;
    render(
      <Studio
        business={business}
        initialCreatives={[creative({ status: "approved" })]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /export approved/i }));

    expect(await screen.findByText("The ad pack didn't download. Check your connection and tap Download again.")).toBeInTheDocument();
    expect(h.downloadBlob).not.toHaveBeenCalled();
  });
});

describe("<Studio> empty state", () => {
  it("#1598: no ads is one block (title, line, one solid Make ads); no stepper, header, tabs or Create campaign (0)", () => {
    render(<Studio business={business} initialCreatives={[]} />);
    const block = screen.getByRole("region", { name: "No ads yet" });
    expect(within(block).getByText("AdBrain makes 3 ads from your business details in about a minute.")).toBeInTheDocument();
    expect(within(block).getByRole("link", { name: "Make ads" })).toHaveAttribute("href", "/create");
    expect(screen.queryByRole("button", { name: /Create campaign/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Create campaign/ })).toBeNull();
    expect(screen.queryByRole("searchbox", { name: "Search ads" })).toBeNull();
    expect(screen.queryByText(/Ads\s*\(0\)/)).toBeNull();
    // Writing a brief here still works, behind the closed 'Make more ads'.
    expect(screen.getByText("Make more ads").closest("details")).not.toHaveAttribute("open");
  });

  it("#1598: with ads, Create campaign is the one solid primary; the card's Share is outline", () => {
    render(<Studio business={business} initialCreatives={[creative({ status: "approved" })]} />);
    expect(screen.getByRole("link", { name: /Create campaign \(1\)/ }).className).toContain("bg-primary");
    const share = screen.getByRole("button", { name: "Share to WhatsApp or Instagram" });
    expect(share.className).not.toMatch(/(^|\s)bg-primary(\s|$)/);
    expect(screen.queryByRole("region", { name: "No ads yet" })).toBeNull();
  });
});

describe("<Studio> review board", () => {
  it("keeps status counts and keyboard filtering available with many ads", async () => {
    const user = userEvent.setup();
    const ads = Array.from({ length: 40 }, (_, index) =>
      creative({ id: `c${index}`, status: index < 13 ? "approved" : "draft" }));
    render(<Studio business={business} initialCreatives={ads} />);
    const status = screen.getByRole("group", { name: "Ad status" });
    expect(within(status).getByRole("radio", { name: "All (40)" })).toBeChecked();
    const approved = within(status).getByRole("radio", { name: "Approved (13)" });
    approved.focus();
    await user.keyboard(" ");
    expect(approved).toBeChecked();
    expect(within(status).getByRole("radio", { name: "Needs review (27)" })).not.toBeChecked();
    expect(screen.getByRole("link", { name: "Create campaign (13)" })).toHaveAttribute(
      "href",
      `/campaigns?new=1&creatives=${ads.slice(0, 13).map((ad) => ad.id).join(",")}`,
    );
  });

  it("#3397: the stepper, header and batch line read in Hindi", () => {
    const ads = [0, 1, 2].map((index) => creative({ id: `c${index}`, status: index < 2 ? "approved" : "draft", variant_group: index < 2 ? "g-new" : "g-old", created_at: index < 2 ? "2026-10-26T09:30:00Z" : "2026-10-14T05:00:00Z" }));
    render(<NoticesProvider words={{ locale: "hi", messages: hiMessages.notices } as never}><Studio business={business} initialCreatives={ads} locale="hi" /></NoticesProvider>);
    expect(screen.getByRole("list", { name: "विज्ञापन के चरण" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "कैंपेन बनाएँ (2)" })).toBeInTheDocument();
    expect(screen.getByText("मंज़ूर किए हुए डाउनलोड करें (2)")).toBeInTheDocument();
    expect(screen.getByText(/बनाए गए 26 .* · 2 विज्ञापन/)).toBeInTheDocument();
    expect(screen.queryByText(/ads$/)).toBeNull();
    expect(screen.queryByText(/Create campaign|Export approved/)).toBeNull();
  });

  // #1162: on a phone the details sit below every batch; a tile tap must bring them into view.
  it.each([
    { width: "phone", wide: false, scrolls: true },
    { width: "lg", wide: true, scrolls: false },
  ])("scrolls Ad details into view on a tile tap only below lg ($width)", ({ wide, scrolls }) => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width") ? wide : false }));
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: scrollIntoView });
    try {
      render(<Studio business={business} initialCreatives={[creative({ id: "c1", headline: "First ad" }), creative({ id: "c2", headline: "Second ad" })]} />);
      const tile = within(screen.getByRole("region", { name: "Ads" })).getByRole("button", { name: "Second ad Needs review" });
      tile.focus();
      fireEvent.click(tile);
      expect(tile).toHaveAttribute("aria-pressed", "true");
      expect(tile).toHaveFocus();
      if (scrolls) {
        expect(scrollIntoView).toHaveBeenCalledTimes(1);
        expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole("region", { name: "Ad details" }));
        expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "smooth" });
      } else {
        expect(scrollIntoView).not.toHaveBeenCalled();
      }
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
      vi.unstubAllGlobals();
    }
  });

  it("keeps duplicate headlines selectable by keyboard and search", async () => {
    const user = userEvent.setup();
    const variants = [
      creative({ id: "c2", headline: "Same offer", primary_text: "Second concept copy." }),
      creative({ id: "c1", headline: "Same offer", primary_text: "First concept copy." }),
    ];
    render(<Studio business={business} initialCreatives={variants} />);
    const board = within(screen.getByRole("region", { name: "Ads" }));
    const [first, second] = board.getAllByRole("button", { name: "Same offer Needs review" });
    second.focus();
    await user.keyboard("{Enter}");
    expect(second).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByRole("region", { name: "Ad details" })).getByText("First concept copy.")).toBeInTheDocument();

    // #1287: 44 px tap target on phones (it was 40).
    expect(screen.getByRole("searchbox", { name: "Search ads" })).toHaveClass("h-11");
    await user.type(screen.getByRole("searchbox", { name: "Search ads" }), "Second concept copy.");
    expect(first).toHaveAttribute("aria-pressed", "true");
    expect(board.getAllByRole("button", { name: "Same offer Needs review" })).toHaveLength(1);
  });

  it("opens a requested creative in the inspector", () => {
    render(
      <Studio
        business={business}
        initialCreatives={[
          creative(),
          creative({ id: "second", headline: "Second concept" }),
        ]}
        initialCreativeId="second"
      />,
    );
    expect(
      within(
        screen.getByRole("region", { name: "Ad details" }),
      ).getByRole("heading", { name: "Second concept" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Second concept Needs review" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("filters, searches, and clears an empty result", async () => {
    const user = userEvent.setup();
    render(
      <Studio
        business={business}
        initialCreatives={[
          creative(),
          creative({
            id: "second",
            headline: "Second concept",
            status: "approved",
          }),
        ]}
        initialFilter="approved"
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Cut your power bill Needs review" }),
    ).not.toBeInTheDocument();
    await user.type(
      screen.getByRole("searchbox", { name: "Search ads" }),
      "no match",
    );
    expect(screen.getByText("No matching creatives")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(
      screen.getByRole("button", { name: "Cut your power bill Needs review" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Second concept Approved" }),
    ).toBeInTheDocument();
  });

  it("advances to the next draft when approval removes the selected item from the filter", async () => {
    render(
      <Studio
        business={business}
        initialCreatives={[
          creative(),
          creative({ id: "second", headline: "Second concept" }),
        ]}
        initialFilter="draft"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^approve$/i }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Cut your power bill Needs review" }),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("heading", { name: "Second concept" }),
    ).toBeInTheDocument();
  });

  it("keeps a failed approval visible and retryable", async () => {
    const user = userEvent.setup();
    h.setCreativeStatus.mockResolvedValueOnce({
      ok: false,
      error: "Save failed",
    });
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await user.click(screen.getByRole("button", { name: /^approve$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
    expect(
      screen.getByRole("button", { name: /export approved/i }),
    ).toBeDisabled();
    const retry = screen.getByRole("button", { name: /^approve$/i });
    await waitFor(() => expect(retry).toBeEnabled());
    await user.click(retry);
    await waitFor(() => expect(h.setCreativeStatus).toHaveBeenCalledTimes(2));
    expect(h.setCreativeStatus).toHaveBeenNthCalledWith(2, "c1", "approved");
    expect(
      await screen.findByRole("button", { name: /unapprove/i }),
    ).toBeInTheDocument();
  });

  it("keeps a creative visible after a thrown approval error", async () => {
    h.setCreativeStatus.mockRejectedValueOnce(new Error("offline"));
    render(<Studio business={business} initialCreatives={[creative()]} />);
    await userEvent.setup().click(screen.getByRole("button", { name: /^approve$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't update approval. Check your connection and try again.",
    );
    expect(
      screen.getByRole("heading", { name: "Cut your power bill" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^approve$/i })).toBeInTheDocument();
  });

  it("keeps a creative after a thrown delete error", async () => {
    h.deleteCreative.mockRejectedValueOnce(new Error("offline"));
    render(<Studio business={business} initialCreatives={[creative()]} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete ad" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't delete this ad",
    );
    expect(
      screen.getByRole("heading", { name: "Cut your power bill" }),
    ).toBeInTheDocument();
  });

  it("keeps keyboard focus in the preview and restores it on Escape", async () => {
    const user = userEvent.setup();
    render(<Studio business={business} initialCreatives={[creative()]} />);
    const trigger = screen.getByRole("button", {
      name: "Preview Cut your power bill",
    });
    await user.click(trigger);
    const close = screen.getByRole("button", { name: "Close preview" });
    expect(close).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
  });

  it("marks Review as the current workflow step for unapproved ads", () => {
    render(
      <Studio
        business={business}
        initialCreatives={[creative({ image_url: null })]}
      />,
    );
    const steps = within(screen.getByRole("list", { name: "Steps to an ad" }));
    expect(steps.getByText("Review").closest("li")).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("Image unavailable")).toBeInTheDocument();
  });
});

// #762: CPO's first-time-owner walk (#681): 86 ads in one flat list, 75 "Needs review"; the owner
// couldn't find the 2 just made. Ads now sit in their Create batch, newest first.
describe("<Studio> review board batches (#762)", () => {
  const now = Date.parse("2026-10-26T10:00:00Z");
  const day = 24 * 60 * 60 * 1000;
  const made = (id: string, group: string, daysAgo: number, over: Partial<Creative> = {}) =>
    creative({ id, variant_group: group, headline: `Ad ${id}`, created_at: new Date(now - daysAgo * day).toISOString(), ...over });
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(now); });
  afterEach(() => { vi.useRealTimers(); });

  it("shows the newest batch first and open, with older batches folded", () => {
    render(<Studio business={business} initialCreatives={[made("old1", "g-old", 3), made("new1", "g-new", 0), made("old2", "g-old", 3), made("new2", "g-new", 0)]} />);
    const board = within(screen.getByRole("region", { name: "Ads" }));
    expect(board.getByRole("button", { name: "Ad new1 Needs review" })).toBeVisible();
    expect(board.getByRole("button", { name: "Ad new1 Needs review" })).toHaveAttribute("aria-pressed", "true");
    expect(board.getByRole("button", { name: "Ad new2 Needs review" })).toBeVisible();
    expect(board.getByText(/23 Oct, [^·]+ · 2 ads/)).toBeVisible();
    expect(board.getByRole("button", { name: "Ad old1 Needs review" })).not.toBeVisible();
    expect(screen.queryByText(/Variant \d of \d/)).not.toBeInTheDocument();
  });

  // #724 walk: six same-day batches all read "Made 26 Oct"; the header said Ads (88) beside All (78).
  it("tells same-day batches apart by time, and the header counts what All shows", () => {
    const at = (iso: string, id: string, group: string, over: Partial<Creative> = {}) => creative({ id, variant_group: group, headline: `Ad ${id}`, created_at: iso, ...over });
    render(<Studio business={business} initialCreatives={[
      at("2026-10-26T09:30:00Z", "late", "g-late"), at("2026-10-26T05:00:00Z", "early", "g-early"),
      at("2026-10-14T05:00:00Z", "stale", "g-stale"),
    ]} />);
    const board = within(screen.getByRole("region", { name: "Ads" }));
    expect(board.getByText(/today, 3:00\s?pm · 1 ad/i)).toBeVisible();
    expect(board.getByText(/today, 10:30\s?am · 1 ad/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Ads \(2\)/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "All (2)" })).toBeInTheDocument();
  });

  it("sets unreviewed ads older than 7 days aside, out of the Needs review count", () => {
    render(<Studio business={business} initialCreatives={[made("new1", "g-new", 0), made("stale", "g-stale", 10), made("kept", "g-stale", 10, { status: "approved" })]} />);
    expect(screen.getByRole("radio", { name: "Needs review (1)" })).toBeInTheDocument();
    const board = within(screen.getByRole("region", { name: "Ads" }));
    expect(board.getByText(/Set aside \(1\): not picked, or unreviewed after 7 days/)).toBeVisible();
    expect(board.getByRole("button", { name: "Ad stale Needs review" })).not.toBeVisible();
    // Approved ads are never set aside.
    expect(board.getByText(/16 Oct, [^·]+ · 1 ad\b/)).toBeVisible();
  });

  it("#1148: once one ad from a Create batch is used, the others are set aside, not 'Needs review'", () => {
    render(<Studio business={business} initialCreatives={[made("picked", "g1", 0, { status: "approved" }), made("other1", "g1", 0), made("other2", "g1", 0), made("fresh", "g2", 0)]} />);
    expect(screen.getByRole("radio", { name: "Needs review (1)" })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Ads" })).getByText(/Set aside \(2\)/)).toBeVisible();
  });
});

// #1261: an owner who left Create mid-batch sees on return whether ads are still coming, or how many couldn't be made.
describe("<Studio> the newest batch on return (#1261)", () => {
  const GEN = "3a4f5333-877d-420b-8375-cafd4c742441";
  const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();
  const made = (id: string, seconds: number) => creative({ id, headline: `Ad ${id}`, brief: "AC service bookings in Mohali", variant_group: GEN, created_at: ago(seconds) } as Partial<Creative>);
  const statusCalls = () => vi.mocked(global.fetch).mock.calls.filter(([url]) => String(url).startsWith(`/api/creatives/generate?businessId=b1&generationId=${GEN}`));

  it("says how many couldn't be made and makes them again with the batch's own brief in one tap", async () => {
    const saved = [made("a", 600), made("b", 560)];
    vi.mocked(global.fetch).mockImplementation(async (url, init) => (String(url).startsWith("/api/creatives/generate?")
      ? okJson({ status: "partial", creatives: saved, count: 2, expectedCount: 3 })
      : init?.method === "POST" ? okJson({ creatives: [made("c", 0)] }) : okJson({ creatives: [] })) as unknown as Response);
    render(<Studio business={business} initialCreatives={saved} />);
    expect(await screen.findByText("1 of 3 ads couldn't be made this time.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Make 1 more" }));
    await waitFor(() => expect(vi.mocked(global.fetch).mock.calls.some(([, init]) => init?.method === "POST")).toBe(true));
    const [, post] = vi.mocked(global.fetch).mock.calls.find(([, init]) => init?.method === "POST")!;
    expect(JSON.parse(String(post!.body))).toMatchObject({ businessId: "b1", brief: "AC service bookings in Mohali", count: 1 });
  });

  it("says more are still being made, re-checks, and adds the late ad when it lands", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const first = [made("a", 40)];
      let answer = { status: "partial", creatives: first, count: 1, expectedCount: 3 };
      vi.mocked(global.fetch).mockImplementation(async () => okJson(answer) as unknown as Response);
      render(<Studio business={business} initialCreatives={first} />);
      await act(async () => {});
      expect(screen.getByText("2 more ads are still being made. They appear here when they're ready.")).toBeInTheDocument();
      answer = { status: "complete", creatives: [...first, made("b", 10), made("c", 1)], count: 3, expectedCount: 3 };
      await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
      expect(statusCalls()).toHaveLength(2);
      expect(screen.queryByText(/still being made/)).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /Ad c/ }).length).toBeGreaterThan(0);
    } finally { vi.useRealTimers(); }
  });

  it("leaves batches older than 2 hours alone", async () => {
    render(<Studio business={business} initialCreatives={[made("a", 3 * 3600)]} />);
    await act(async () => {});
    expect(statusCalls()).toHaveLength(0);
  });

describe("#1901: the Studio tile says whose picture it is", () => {
  it("shows Your photo on an owner-photo ad", () => {
    render(<Studio business={business} initialCreatives={[creative({ generation: { image: { provider: "owner-photo" } } })]} />);
    expect(screen.getByText("Your photo")).toBeInTheDocument();
  });
});
});
