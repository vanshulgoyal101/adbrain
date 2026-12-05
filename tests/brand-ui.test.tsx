// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrandForm } from "@/components/brand-form";
import { BrandAssets } from "@/components/brand-assets";
import { Instructions } from "@/components/instructions";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";
import type { AdInstruction, BrandAsset, Business } from "@/lib/types";
// #403 S6: the confirm dialog has its own tests (confirm-dialog.test.tsx); here window.confirm stands in for the owner's answer.
vi.mock("@/components/ui/confirm-dialog", () => ({
  useConfirm: () => [async (options: { title: string; description?: string }) => window.confirm([options.title, options.description].filter(Boolean).join(" ")), null],
}));

// vi.mock factories are hoisted above module scope, so the spies must be too.
const h = vi.hoisted(() => ({
  saveBusiness: vi.fn(),
  saveInstruction: vi.fn(),
  deleteInstruction: vi.fn(),
  refresh: vi.fn(),
  storageFrom: vi.fn(),
  databaseFrom: vi.fn(),
}));
const { saveBusiness, saveInstruction, deleteInstruction } = h;

vi.mock("@/app/(app)/brand/actions", () => ({ saveBusiness: h.saveBusiness }));
vi.mock("@/app/(app)/brand/instruction-actions", () => ({
  saveInstruction: h.saveInstruction,
  deleteInstruction: h.deleteInstruction,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ storage: { from: h.storageFrom }, from: h.databaseFrom }),
}));

const business = (over: Partial<Business> = {}): Business =>
  ({
    id: "b1",
    name: "Solaride",
    vertical: "solar energy",
    website: "https://solaride.in",
    description: "Rooftop solar",
    brand_voice: "warm",
    primary_color: "#2563EB",
    secondary_color: null,
    font: null,
    target_audience: "homeowners",
    languages: ["English", "Hindi"],
    locations: ["Jaipur", "Ajmer"],
    usps: ["Affordable, transparent pricing", "25-year warranty"],
    offers: ["Free survey"],
    logo_url: null,
    ...over,
  }) as unknown as Business;

const instruction = (over: Partial<AdInstruction> = {}): AdInstruction =>
  ({
    id: "i1",
    business_id: "b1",
    title: "Tone rules",
    content: "Be warm and concrete.",
    is_active: true,
    ...over,
  }) as unknown as AdInstruction;

beforeEach(() => {
  vi.clearAllMocks();
  saveBusiness.mockResolvedValue({ ok: true });
  saveInstruction.mockResolvedValue({ ok: true });
  deleteInstruction.mockResolvedValue({ ok: true });
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ extraction: {} }),
  }) as unknown as typeof fetch;
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

describe("<BrandForm> prefill", () => {
  it("updates an untouched logo field after an asset upload or deletion refresh", () => {
    const { container, rerender } = render(<BrandForm business={business({ logo_url: "https://example.com/old.png" })} />);
    rerender(<BrandForm business={business({ logo_url: "https://example.com/new.png" })} />);
    expect(container.querySelector('[name="logo_url"]')).toHaveValue("https://example.com/new.png");
    rerender(<BrandForm business={business({ logo_url: null })} />);
    expect(container.querySelector('[name="logo_url"]')).toHaveValue("");
  });

  it("shows the full link ads will use for a website saved or typed as a bare domain (#470)", () => {
    const { container } = render(<BrandForm business={business({ website: "vanshul.com" })} />);
    expect(screen.getByRole("link", { name: "https://vanshul.com" })).toHaveAttribute("href", "https://vanshul.com");
    fireEvent.change(container.querySelector('[name="website"]')!, { target: { value: "www.solaride.in/solar" } });
    expect(screen.getByRole("link", { name: "https://www.solaride.in/solar" })).toHaveAttribute("rel", "noopener noreferrer");
    fireEvent.change(container.querySelector('[name="website"]')!, { target: { value: "not a site" } });
    expect(screen.queryByText(/Ads link to/)).toBeNull();
  });

  it("does not overwrite an explicit unsaved logo edit on refresh", () => {
    const { container, rerender } = render(<BrandForm business={business()} />);
    fireEvent.change(container.querySelector('[name="logo_url"]')!, { target: { value: "https://example.com/manual.png" } });
    rerender(<BrandForm business={business({ logo_url: "https://example.com/upload.png" })} />);
    expect(container.querySelector('[name="logo_url"]')).toHaveValue("https://example.com/manual.png");
  });

  it.each(["image/svg+xml", "image/gif", "text/html", ""])("rejects unsupported asset type %s before uploading", (type) => {
    render(<BrandAssets businessId="b1" initialAssets={[]} />);
    fireEvent.change(screen.getByLabelText("Image file"), {
      target: { files: [new File(["asset"], "asset", { type })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(screen.getByText("Choose a PNG, JPEG or WebP image.")).toBeInTheDocument();
    expect(h.storageFrom).not.toHaveBeenCalled();
  });

  // #2345: the app layout's notices words reach the client fallbacks, so a Hindi owner reads Hindi with no server reply.
  it("shows its own fallbacks in the owner's language", () => {
    render(<NoticesProvider words={{ locale: "hi", messages: hi.notices }}><BrandAssets businessId="b1" initialAssets={[]} /></NoticesProvider>);
    fireEvent.change(screen.getByLabelText(hi.notices.brandTexts.imageFile), { target: { files: [new File(["x".repeat(6 * 1024 * 1024)], "big.png", { type: "image/png" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(screen.getByText("5 MB से छोटी तस्वीर चुनें।")).toBeInTheDocument();
    expect(h.storageFrom).not.toHaveBeenCalled();
  });

  // #1317: a prospect with no website fills Brand from a pasted bio or listing, through the same autofill.
  it("fills a new Brand from a pasted bio when there's no website", async () => {
    vi.mocked(global.fetch).mockResolvedValue({ ok: true, json: async () => ({ extraction: { description: "Rooftop solar for homes", phone: "+919829012345", name: "SunPeak Solar" } }) } as unknown as Response);
    render(<BrandForm business={null} />);
    fireEvent.click(screen.getByRole("button", { name: "No website? Paste a bio or listing" }));
    const fill = screen.getByRole("button", { name: "Fill from this text" });
    expect(fill).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Instagram bio, Google listing or catalogue text"), { target: { value: "SunPeak Solar: rooftop solar for homes in Jaipur. Call 98290 12345" } });
    fireEvent.click(fill);
    await waitFor(() => expect(screen.getByPlaceholderText("What your business does, in a sentence or two.")).toHaveValue("Rooftop solar for homes"));
    const [url, init] = vi.mocked(global.fetch).mock.calls[0];
    expect(url).toBe("/api/brand/autofill");
    expect(JSON.parse(String(init!.body))).toEqual({ text: "SunPeak Solar: rooftop solar for homes in Jaipur. Call 98290 12345" });
    // #1379: the required name is filled too, and the note says where it came from.
    expect(screen.getByPlaceholderText("Your business name")).toHaveValue("SunPeak Solar");
    expect(screen.getByText(/^Filled from your text: name, description, phone number\./)).toBeInTheDocument();
  });

  it("#1379: autofill never replaces a name the owner typed", async () => {
    vi.mocked(global.fetch).mockResolvedValue({ ok: true, json: async () => ({ extraction: { description: "Rooftop solar for homes", name: "Solaride" } }) } as unknown as Response);
    render(<BrandForm business={null} />);
    fireEvent.change(screen.getByPlaceholderText("Your business name"), { target: { value: "SunPeak" } });
    fireEvent.change(document.querySelector('input[name="website"]')!, { target: { value: "solaride.in" } });
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    await waitFor(() => expect(screen.getByPlaceholderText("What your business does, in a sentence or two.")).toHaveValue("Rooftop solar for homes"));
    expect(screen.getByPlaceholderText("Your business name")).toHaveValue("SunPeak");
  });

  it("starts empty for a brand new business", () => {
    render(<BrandForm business={null} />);
    expect(screen.getByPlaceholderText("Your business name")).toHaveValue("");
    expect(screen.getByPlaceholderText("example.com")).toHaveValue("");
  });

  it("joins list fields the way the server action expects", () => {
    const { container } = render(<BrandForm business={business()} />);
    const value = (name: string) =>
      (container.querySelector(`[name="${name}"]`) as HTMLTextAreaElement | HTMLInputElement)
        ?.value;
    // Every list field is newline-joined: an entry may itself contain a comma
    // ("Austin, Texas"), so a comma can never act as the separator.
    expect(value("languages")).toBe("English\nHindi");
    expect(value("locations")).toBe("Jaipur\nAjmer");
    expect(value("usps")).toBe(
      "Affordable, transparent pricing\n25-year warranty",
    );
  });

  it("carries the business id so the action updates instead of inserting", () => {
    const { container } = render(<BrandForm business={business()} />);
    const hidden = container.querySelector('input[name="id"]');
    expect(hidden).toHaveValue("b1");
  });

  it("previews the context AdBrain will use and updates as fields change", () => {
    render(<BrandForm business={business()} />);
    const preview = screen.getByRole("region", { name: "Preview" });
    expect(preview).toHaveTextContent("Free survey");
    expect(preview).toHaveTextContent("WhohomeownersWhereJaipur");
    expect(preview).toHaveTextContent("Voicewarm");

    fireEvent.change(screen.getByLabelText("Target audience"), {
      target: { value: "apartment owners" },
    });
    expect(preview).toHaveTextContent("Whoapartment owners");
  });

  // #847: audience text that names the area read "…in Austin. in Austin" as one sentence.
  it("lists each preview fact on its own line, never a joined sentence", () => {
    render(<BrandForm business={business({ target_audience: "families in the Jaipur area", brand_voice: "Warm, plain-spoken." })} />);
    const preview = screen.getByRole("region", { name: "Preview" });
    expect(preview).not.toHaveTextContent(/area\. in|\. voice/);
    expect(preview).toHaveTextContent("VoiceWarm, plain-spoken.");
  });

  // #2980: these answers wrap on a phone (textarea) but stay one line.
  it("wraps long audience, voice and address answers without allowing line breaks", () => {
    render(<BrandForm business={business()} />);
    for (const label of ["Target audience", "Brand voice", "Address"]) {
      const field = screen.getByLabelText(label) as HTMLTextAreaElement;
      expect(field.tagName).toBe("TEXTAREA");
      fireEvent.change(field, { target: { value: "first part\nsecond part" } });
      expect(field.value).toBe("first part second part");
    }
  });

  it("updates brand readiness as missing context is supplied", () => {
    render(<BrandForm business={business({ offers: [], usps: [] })} />);
    const preview = screen.getByRole("region", { name: "Preview" });
    expect(preview).toHaveTextContent("2 of 5 ready");

    fireEvent.change(screen.getByLabelText(/^Offers/), {
      target: { value: "Free survey" },
    });

    expect(preview).toHaveTextContent("3 of 5 ready");
  });

  // #681 (Dev 2's 390 px walk): a no-website owner who filled every essential read "1 of 6 ready".
  it("counts what ads need: name, area and an offer, without brand voice or audience text", () => {
    render(<BrandForm business={business({ website: null, brand_voice: null, target_audience: null, usps: [], languages: [] })} />);
    const preview = screen.getByRole("region", { name: "Preview" });
    expect(preview).toHaveTextContent("3 of 5 ready");
    // #1171: WhatsApp is the default, so a website is only asked for instant forms, not counted.
    expect(screen.queryByRole("link", { name: /website/i })).not.toBeInTheDocument();
  });

  it("links each missing item to the section that fills it", () => {
    render(<BrandForm business={business({ locations: [], offers: [], usps: [] })} />);
    expect(screen.getByRole("link", { name: "Add audience and area" })).toHaveAttribute("href", "#brand-creative");
    expect(screen.getByRole("link", { name: "Add offer or proof point" })).toHaveAttribute("href", "#brand-creative");
  });

  // #763: owners see plain words on the Brand page, not internal names.
  it("uses plain words: Why customers choose you, Logo link, Preview, Save your business", () => {
    render(<BrandForm business={null} />);
    for (const label of [/^Why customers choose you/, /^Logo link/]) expect(screen.getByLabelText(label)).toBeInTheDocument();
    expect(screen.getByText("Preview")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save your business" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Brand Brain|USPs|Logo URL|Live context check/);
  });

  it("on a phone, the fields come before the readiness panel, and area and offers before styling", () => {
    render(<BrandForm business={null} />);
    const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(screen.getByLabelText(/^Business name/), screen.getByRole("region", { name: "Preview" }))).toBe(true);
    for (const essential of [/^Locations served/, /^Offers/]) {
      for (const optional of ["Brand voice", "Primary color", /^Font/, "Logo link"]) {
        expect(follows(screen.getByText(essential, { selector: "span" }), screen.getAllByText(optional, { selector: "span" })[0]), `${essential} before ${optional}`).toBe(true);
      }
    }
  });

  // #1171: WhatsApp is the default destination. #1238: the label says what a website is for (autofill), not 'only for instant forms'.
  it("does not count a website towards readiness and says it's optional, for autofill", () => {
    render(<BrandForm business={business({ website: null, phone: "+91 98765 43210" })} />);
    const preview = screen.getByRole("region", { name: "Preview" });
    expect(preview).toHaveTextContent("3 of 5 ready");
    expect(screen.getByLabelText("Website (optional: lets AdBrain fill this page for you)")).toBe(screen.getByPlaceholderText("example.com"));

    fireEvent.change(screen.getByPlaceholderText("example.com"), {
      target: { value: "https://example.com" },
    });

    expect(preview).toHaveTextContent("3 of 5 ready");
  });

  it("asks for a logo and real photos, linking to the asset section (#195)", () => {
    const { rerender } = render(<BrandForm business={business()} />);
    expect(screen.getByRole("link", { name: "Add logo" })).toHaveAttribute("href", "#brand-assets");
    expect(screen.getByRole("link", { name: "Add real photos" })).toHaveAttribute("href", "#brand-assets");

    rerender(<BrandForm business={business({ logo_url: "https://example.com/logo.png" })} photoCount={2} />);
    expect(screen.queryByRole("link", { name: "Add logo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add real photos" })).not.toBeInTheDocument();
  });

  it("keeps the Save area in flow and a keyboard jump available while saving", async () => {
    let finishSave!: (result: { ok: boolean }) => void;
    saveBusiness.mockImplementationOnce(() => new Promise(resolve => { finishSave = resolve; }));
    render(<BrandForm business={business()} />);
    const jump = screen.getByRole("link", { name: "Jump to Save your business" });
    const save = screen.getByRole("button", { name: "Save your business" });
    const area = screen.getByRole("group", { name: "Save your business" });
    expect(jump).toHaveAttribute("href", `#${area.id}`);
    expect(area).toContainElement(save);
    expect(area).not.toHaveClass("sticky");
    expect(area).not.toHaveClass("fixed");

    fireEvent.click(save);
    await waitFor(() => expect(saveBusiness).toHaveBeenCalledOnce());
    expect(save).toBeDisabled();
    area.focus();
    expect(area).toHaveFocus();
    await act(async () => finishSave({ ok: true }));
  });

  it("leaves a visible field in place and scrolls a clipped focused field", () => {
    render(<BrandForm business={business()} />);
    const description = screen.getByRole("textbox", { name: "Description" });
    const scroll = vi.fn();
    Object.defineProperty(description, "scrollIntoView", { value: scroll, configurable: true });
    const bounds = vi.spyOn(description, "getBoundingClientRect");
    const rect = (top: number, bottom: number) => ({
      top, bottom, left: 20, right: 220, width: 200, height: bottom - top, x: 20, y: top, toJSON: () => ({}),
    }) as DOMRect;

    bounds.mockReturnValue(rect(100, 160));
    fireEvent.focus(description);
    expect(scroll).not.toHaveBeenCalled();
    bounds.mockReturnValue(rect(window.innerHeight - 30, window.innerHeight + 30));
    fireEvent.focus(description);
    expect(scroll).toHaveBeenCalledWith({ block: "center", inline: "nearest" });
  });

  it("does not claim a newly edited brand is still saved", async () => {
    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: "Save your business" }));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(saveBusiness).toHaveBeenCalledOnce();

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "New unsaved description" },
    });
    expect(screen.getByLabelText("Description")).toHaveValue("New unsaved description");
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Rooftop solar" } });
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  // #681 (QA stranger walk): after Save, the next step is right beside it, not a hunt through the nav.
  it("offers Create ads next to Saved, only while the save is current", async () => {
    render(<BrandForm business={business()} />);
    expect(screen.queryByRole("link", { name: "Next: Create ads" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save your business" }));
    expect(await screen.findByRole("link", { name: "Next: Create ads" })).toHaveAttribute("href", "/create");
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "New unsaved description" } });
    expect(screen.queryByRole("link", { name: "Next: Create ads" })).not.toBeInTheDocument();
  });

  it("preserves an in-flight edit until its own save succeeds", async () => {
    let finishSave!: (result: { ok: boolean }) => void;
    saveBusiness.mockImplementationOnce(() => new Promise(resolve => { finishSave = resolve; }));
    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: "Save your business" }));
    await waitFor(() => expect(saveBusiness).toHaveBeenCalledOnce());
    expect((saveBusiness.mock.calls[0][1] as FormData).get("description")).toBe("Rooftop solar");

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Edited while saving" },
    });
    expect(screen.getByRole("button", { name: "Save your business" })).toBeDisabled();
    await act(async () => finishSave({ ok: true }));
    expect(screen.getByLabelText("Description")).toHaveValue("Edited while saving");
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save your business" }));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect((saveBusiness.mock.calls[1][1] as FormData).get("description")).toBe("Edited while saving");
  });

  it("keeps failed-save edits available for retry", async () => {
    saveBusiness.mockResolvedValueOnce({ ok: false, error: "Synthetic save failed" });
    render(<BrandForm business={business()} />);
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Draft description" } });
    fireEvent.click(screen.getByRole("button", { name: "Save your business" }));
    expect(await screen.findByText("Synthetic save failed")).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveValue("Draft description");
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save your business" }));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect((saveBusiness.mock.calls[1][1] as FormData).get("description")).toBe("Draft description");
  });

  it("announces Saved and a failed save in a status region that is there before the save (#1262)", async () => {
    saveBusiness.mockResolvedValueOnce({ ok: false, error: "Synthetic save failed" });
    render(<BrandForm business={business()} />);
    const statuses = () => screen.getAllByRole("status").map((node) => node.textContent ?? "");
    const before = screen.getAllByRole("status").length;
    expect(before).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Save your business" }));
    await screen.findByText("Synthetic save failed");
    expect(screen.getAllByRole("status")).toHaveLength(before);
    expect(statuses()).toContain("Synthetic save failed");
    fireEvent.click(screen.getByRole("button", { name: "Save your business" }));
    await screen.findByText("Saved");
    expect(statuses().map((text) => text.trim())).toContain("Saved");
  });
});

describe("<BrandAssets> persistence", () => {
  const asset = { id: "asset-1", business_id: "b1", type: "logo", url: "https://storage.example/storage/v1/object/public/brand-assets/b1/logo/file.png", notes: "Main logo" } as BrandAsset;
  function setup({ recordError = false, logoError = false, storageError = false } = {}) {
    const remove = vi.fn().mockResolvedValue({ error: storageError ? { message: "storage failed" } : null });
    const upload = vi.fn().mockResolvedValue({ error: null });
    h.storageFrom.mockReturnValue({ remove, upload, getPublicUrl: () => ({ data: { publicUrl: asset.url } }) });
    const filters = vi.fn();
    h.databaseFrom.mockImplementation((table: string) => {
      const failed = table === "businesses" ? logoError : recordError;
      const result = { data: failed ? null : asset, error: failed ? { message: "write failed" } : null };
      const query = {
        update: () => query, insert: () => query, delete: () => query, select: () => query,
        eq: (key: string, value: string) => { filters(key, value); return query; },
        single: async () => result, maybeSingle: async () => result,
        then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
      };
      return query;
    });
    return { remove, upload, filters };
  }
  function uploadFile() {
    fireEvent.change(screen.getByLabelText("Image file"), { target: { files: [new File(["image"], "logo.png", { type: "image/png" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
  }

  it("cleans up an uploaded file when its asset record cannot be saved", async () => {
    const { remove } = setup({ recordError: true });
    render(<BrandAssets businessId="b1" initialAssets={[]} />);
    uploadFile();
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the picture. Try again.");
    expect(remove).toHaveBeenCalledWith([expect.stringMatching(/^b1\/logo\//)]);
    expect(screen.queryByRole("button", { name: "Delete asset" })).toBeNull();
  });

  it("keeps a saved asset visible and reports a failed brand logo assignment", async () => {
    setup({ logoError: true });
    render(<BrandAssets businessId="b1" initialAssets={[]} />);
    uploadFile();
    expect(await screen.findByRole("alert")).toHaveTextContent("Picture saved, but it couldn't be set as your logo");
    expect(screen.getByRole("button", { name: "Delete asset" })).toBeInTheDocument();
  });

  it("never deletes a file when record deletion fails", async () => {
    const { remove } = setup({ recordError: true });
    render(<BrandAssets businessId="b1" initialAssets={[asset]} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete asset" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't delete the picture. Try again.");
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByRole("img", { name: "Main logo" })).toBeInTheDocument();
  });

  it("clears only the matching brand logo and then removes the confirmed asset file", async () => {
    const { remove, filters } = setup();
    render(<BrandAssets businessId="b1" initialAssets={[asset]} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete asset" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(["b1/logo/file.png"]));
    expect(filters).toHaveBeenCalledWith("logo_url", asset.url);
    expect(filters).toHaveBeenCalledWith("business_id", "b1");
    expect(screen.queryByRole("img", { name: "Main logo" })).toBeNull();
  });

  it("reports storage cleanup failure without pretending the asset record still exists", async () => {
    setup({ storageError: true });
    render(<BrandAssets businessId="b1" initialAssets={[asset]} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete asset" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("its stored file couldn't be deleted");
    expect(screen.queryByRole("img", { name: "Main logo" })).toBeNull();
  });
});

describe("<BrandForm> autofill", () => {
  it("sends the business id once the business exists, so its AI usage is logged on it, and none on first setup (#650)", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ extraction: {} }) });
    global.fetch = fetch as typeof global.fetch;
    const saved = business();
    const { unmount } = render(<BrandForm business={saved} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ url: saved.website, businessId: saved.id });
    unmount();
    render(<BrandForm business={null} />);
    fireEvent.change(document.querySelector('input[name="website"]')!, { target: { value: "solaride.in" } });
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ url: "solaride.in" });
  });
  it("says in plain words what a new business's website filled and what is still missing (#169)", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ extraction: { description: "Family chiropractic in Austin", brand_voice: "calm", target_audience: "desk workers" } }),
    }) as typeof fetch;
    render(<BrandForm business={business({ description: null, brand_voice: null, target_audience: null, locations: [], usps: [], offers: [] } as Partial<Business>)} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    expect(await screen.findByText(
      "Filled from your website: description, voice, audience. Still missing: offers or prices, service areas, phone number. Add them below; ads only state facts your Brand has.",
    )).toBeInTheDocument();
  });
  it("fills the phone from the website's tel: link (#169)", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ extraction: { description: "Family chiropractic in Austin", phone: "+1 512 555 0199" } }),
    }) as typeof fetch;
    render(<BrandForm business={business({ description: null, target_audience: null, locations: [], offers: [], phone: null } as Partial<Business>)} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    expect(await screen.findByText(
      "Filled from your website: description, phone number. Still missing: offers or prices, service areas, audience. Add them below; ads only state facts your Brand has.",
    )).toBeInTheDocument();
    expect(document.querySelector<HTMLInputElement>('input[name="phone"]')?.value).toBe("+1 512 555 0199");
  });
  it("preserves edits made while website extraction is in flight", async () => {
    let finish!: (response: unknown) => void;
    global.fetch = vi.fn(() => new Promise((resolve) => { finish = resolve; })) as typeof fetch;
    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: /Save your business/ })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Target audience"), { target: { value: "Owner's new audience" } });
    finish({ ok: true, json: async () => ({ extraction: { description: "Extracted description", target_audience: "Website audience" } }) });
    await screen.findByDisplayValue("Extracted description");
    expect(screen.getByLabelText("Target audience")).toHaveValue("Owner's new audience");
  });

  it("discards an extraction from a website the owner has since changed", async () => {
    let finish!: (response: unknown) => void;
    global.fetch = vi.fn(() => new Promise((resolve) => { finish = resolve; })) as typeof fetch;
    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText("example.com"), { target: { value: "https://different.example" } });
    finish({ ok: true, json: async () => ({ extraction: { description: "Wrong website description" } }) });
    expect(await screen.findByText(/Website changed during autofill/)).toBeInTheDocument();
    expect(screen.getByDisplayValue("Rooftop solar")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Wrong website description")).toBeNull();
  });

  it("insists on a website first", async () => {
    render(<BrandForm business={business({ website: null })} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    expect(await screen.findByText("Enter your website URL first, or paste a bio or listing.")).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("warns before overwriting work the owner already did", async () => {
    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    await waitFor(() => expect(window.confirm).toHaveBeenCalled());
  });

  it("aborts when the owner declines the overwrite", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    await waitFor(() => expect(window.confirm).toHaveBeenCalled());
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("fills the extracted fields and formats the lists", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        extraction: {
          description: "Rooftop solar for homes",
          vertical: "solar energy",
          usps: ["Fast install", "Local team"],
          languages: ["English", "Hindi"],
        },
      }),
    }) as unknown as typeof fetch;

    const { container } = render(
      <BrandForm business={business({ description: "", usps: [], languages: [] })} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));

    expect(
      await screen.findByDisplayValue("Rooftop solar for homes"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        (container.querySelector('[name="usps"]') as HTMLTextAreaElement).value,
      ).toBe("Fast install\nLocal team"),
    );
    expect(
      (container.querySelector('[name="languages"]') as HTMLInputElement).value,
    ).toBe("English\nHindi");
  });

  it("keeps existing values for fields the extractor didn't return", async () => {
    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(screen.getByDisplayValue("Rooftop solar")).toBeInTheDocument();
  });

  it("shows the server's reason when autofill fails", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "That site could not be reached." }),
    }) as unknown as typeof fetch;

    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    expect(
      await screen.findByText("That site could not be reached."),
    ).toBeInTheDocument();
  });

  it("handles the request throwing", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    render(<BrandForm business={business()} />);
    fireEvent.click(screen.getByRole("button", { name: /autofill/i }));
    expect(await screen.findByText(/We couldn't read that page/i)).toBeInTheDocument();
  });
});

describe("<Instructions>", () => {
  it("retains edited content when saving loses the connection", async () => {
    saveInstruction.mockRejectedValueOnce(new Error("offline"));
    render(<Instructions businessId="b1" instructions={[instruction()]} />);
    fireEvent.change(screen.getByDisplayValue("Tone rules"), { target: { value: "Unsaved rules" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByText(/Your edits are still here/)).toBeInTheDocument();
    expect(screen.getByDisplayValue("Unsaved rules")).toBeInTheDocument();
    expect(h.refresh).not.toHaveBeenCalled();
  });

  it("shows a retryable error when deleting loses the connection", async () => {
    deleteInstruction.mockRejectedValueOnce(new Error("offline"));
    render(<Instructions businessId="b1" instructions={[instruction()]} />);
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(await screen.findByText("Could not delete. Check your connection and retry.")).toBeInTheDocument();
    expect(h.refresh).not.toHaveBeenCalled();
  });

  it("explains what instruction files do", () => {
    render(<Instructions businessId="b1" instructions={[]} />);
    expect(screen.getByText(/Ads use the ones marked Active/i)).toBeInTheDocument();
  });

  it("says when there are none", () => {
    render(<Instructions businessId="b1" instructions={[]} />);
    expect(screen.getByText("No instructions yet.")).toBeInTheDocument();
  });

  it("reveals an editor when adding", () => {
    render(<Instructions businessId="b1" instructions={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    expect(screen.queryByText("No instructions yet.")).toBeNull();
    expect(screen.getByPlaceholderText(/title/i)).toBeInTheDocument();
  });

  it("lists the saved instruction files", () => {
    render(
      <Instructions
        businessId="b1"
        instructions={[instruction(), instruction({ id: "i2", title: "Offer rules" })]}
      />,
    );
    expect(screen.getByDisplayValue("Tone rules")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Offer rules")).toBeInTheDocument();
  });

  it("saves an edited instruction through the server action", async () => {
    render(<Instructions businessId="b1" instructions={[instruction()]} />);
    fireEvent.change(screen.getByDisplayValue("Tone rules"), {
      target: { value: "Tone rules v2" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(saveInstruction).toHaveBeenCalledOnce());
    expect(saveInstruction.mock.calls[0][0]).toMatchObject({
      id: "i1",
      businessId: "b1",
      title: "Tone rules v2",
    });
  });

  it("deletes an instruction after confirming", async () => {
    render(<Instructions businessId="b1" instructions={[instruction()]} />);
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() =>
      expect(deleteInstruction).toHaveBeenCalledWith("i1", "b1"),
    );
  });

  it("leaves the instruction alone if the owner cancels", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<Instructions businessId="b1" instructions={[instruction()]} />);
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(deleteInstruction).not.toHaveBeenCalled();
  });
});

describe("<BrandForm> autofill on leaving the website field (#1025)", () => {
  const autofillCalls = () => (global.fetch as unknown as { mock: { calls: [string][] } }).mock.calls.filter(([url]) => url === "/api/brand/autofill");

  it("runs once for a new, empty Brand when the owner leaves a website address, and fills what it finds", async () => {
    (global.fetch as unknown as { mockResolvedValue: (value: unknown) => void }).mockResolvedValue({ ok: true, json: async () => ({ extraction: { offers: ["Free solar site survey"], phone: "+91 73802 80874" } }) });
    render(<BrandForm business={null} />);
    const website = screen.getByPlaceholderText("example.com");
    fireEvent.change(website, { target: { value: "solaride.in" } });
    fireEvent.blur(website);
    await waitFor(() => expect(autofillCalls()).toHaveLength(1));
    expect(JSON.parse(String((global.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1].body))).toEqual({ url: "solaride.in" });
    expect(window.confirm).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByDisplayValue("+91 73802 80874")).toBeInTheDocument());
    fireEvent.blur(website);
    expect(autofillCalls()).toHaveLength(1);
  });

  it("doesn't run over the owner's own words or for something that isn't an address", async () => {
    render(<BrandForm business={business({ website: "" })} />);
    const website = screen.getByPlaceholderText("example.com");
    fireEvent.change(website, { target: { value: "solaride.in" } });
    fireEvent.blur(website);
    const { unmount } = render(<BrandForm business={null} />);
    const empty = screen.getAllByPlaceholderText("example.com")[1];
    fireEvent.change(empty, { target: { value: "my shop" } });
    fireEvent.blur(empty);
    await act(async () => {});
    expect(autofillCalls()).toHaveLength(0);
    unmount();
  });
});

describe("<BrandForm> autofill proposes service areas (#1037)", () => {
  it("puts the proposed areas in Locations served only when the owner hasn't typed any, and saves nothing by itself", async () => {
    (global.fetch as unknown as { mockResolvedValue: (value: unknown) => void }).mockResolvedValue({ ok: true, json: async () => ({ extraction: { locations: ["Mohali", "Hisar"] } }) });
    const { container } = render(<BrandForm business={null} />);
    const website = screen.getByPlaceholderText("example.com");
    fireEvent.change(website, { target: { value: "solaride.in" } });
    fireEvent.blur(website);
    await waitFor(() => expect((container.querySelector('input[name="locations"]') as HTMLInputElement).value).toBe("Mohali\nHisar"));
    expect(await screen.findByText(/service areas \(check them\)/)).toBeInTheDocument();
    expect(saveBusiness).not.toHaveBeenCalled();
  });
});
