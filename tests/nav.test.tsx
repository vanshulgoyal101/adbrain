// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import en from "../messages/en.json";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Nav } from "@/components/nav";
import { WorkspaceShell } from "@/components/workspace-shell";
import { namespaceMessages } from "@/i18n/locale";

const pathname = vi.fn();
const linkState = vi.hoisted(() => ({ pending: false }));
vi.mock("next/link", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/link")>(),
  default: ({ href, prefetch, ...props }: React.ComponentProps<"a"> & { prefetch?: boolean | null }) => <a href={href} data-prefetch={String(prefetch)} {...props} />,
  useLinkStatus: () => linkState,
}));
vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));
vi.mock("@/components/sign-out-button", () => ({ SignOutButton: () => null }));

const ACTIVE = "bg-white";

beforeEach(() => { pathname.mockReturnValue("/dashboard"); linkState.pending = false; localStorage.clear(); });

describe("<Nav>", () => {
  it("shows saved enquiries before the first visit", async () => {
    const fetcher = vi.fn<(url: string) => Promise<Response>>(async () => Response.json({ count: 4 }));
    vi.stubGlobal("fetch", fetcher);
    render(<WorkspaceShell labels={en.shell} email={null} businessName="Fixture" ownerId="owner" businessId="business"><p>Workspace</p></WorkspaceShell>);
    expect(await within(screen.getByRole("navigation", { name: "Workspace navigation" })).findByText("4")).toBeInTheDocument();
    expect(new URL(fetcher.mock.calls[0][0], "http://localhost").searchParams.get("since")).toBe("1970-01-01T00:00:00.000Z");
  });

  it("shows the owner-scoped new enquiry count and clears it after viewing the inbox", async () => {
    const key = "lead-viewed:owner:business";
    const importedAt = Date.now() - 5_000;
    localStorage.setItem(key, new Date(importedAt - 60_000).toISOString());
    const fetcher = vi.fn(async (url: string) => Response.json({ count: new Date(new URL(url, "http://localhost").searchParams.get("since")!).getTime() < importedAt ? 2 : 0 }));
    vi.stubGlobal("fetch", fetcher);
    const shell = () => <WorkspaceShell labels={en.shell} email="owner@example.invalid" businessName="Fixture" ownerId="owner" businessId="business"><p>Workspace</p></WorkspaceShell>;
    const view = render(shell());
    const navigation = within(screen.getByRole("navigation", { name: "Workspace navigation" }));
    expect(await navigation.findByText("2")).toBeInTheDocument();
    expect(fetcher.mock.calls[0][0]).toContain("/api/leads/unseen?since=");
    pathname.mockReturnValue("/leads");
    view.rerender(shell());
    await waitFor(() => expect(navigation.queryByText("2")).toBeNull());
    expect(new Date(localStorage.getItem(key)!).getTime()).toBeGreaterThan(importedAt);
    pathname.mockReturnValue("/dashboard");
    view.rerender(shell());
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(navigation.queryByText("2")).toBeNull();
  });

  it("stops polling the badge once signed out (401), and backs off on 429 (#1214, #1541)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    const statuses = [429, 401];
    const fetcher = vi.fn(async () => new Response(null, { status: statuses.shift() ?? 200, headers: { "Retry-After": "300" } }));
    vi.stubGlobal("fetch", fetcher);
    try {
      render(<WorkspaceShell labels={en.shell} email={null} businessName="Fixture" ownerId="owner" businessId="business"><p>Workspace</p></WorkspaceShell>);
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      expect(fetcher).toHaveBeenCalledTimes(1);
      await act(async () => { await vi.advanceTimersByTimeAsync(299_000); });
      expect(fetcher).toHaveBeenCalledTimes(1);
      await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
      expect(fetcher).toHaveBeenCalledTimes(2);
      await act(async () => { fireEvent.focus(window); await vi.advanceTimersByTimeAsync(60 * 60_000); });
      expect(fetcher).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("polls the unseen count only while visible, at most every 2 minutes, plus once on focus (#270)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    let visibility: DocumentVisibilityState = "hidden";
    const visibilitySpy = vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    const fetcher = vi.fn(async () => Response.json({ count: 1 }));
    vi.stubGlobal("fetch", fetcher);
    try {
      render(<WorkspaceShell labels={en.shell} email={null} businessName="Fixture" ownerId="owner" businessId="business"><p>Workspace</p></WorkspaceShell>);
      await act(async () => { await vi.advanceTimersByTimeAsync(10 * 60_000); });
      expect(fetcher).not.toHaveBeenCalled();

      visibility = "visible";
      await act(async () => { fireEvent.focus(window); });
      expect(fetcher).toHaveBeenCalledTimes(1);
      await act(async () => { await vi.advanceTimersByTimeAsync(119_000); });
      expect(fetcher).toHaveBeenCalledTimes(1);
      await act(async () => { await vi.advanceTimersByTimeAsync(31_000); });
      expect(fetcher).toHaveBeenCalledTimes(2);
      await act(async () => { await vi.advanceTimersByTimeAsync(10 * 60_000); });
      expect(fetcher.mock.calls.length).toBeLessThanOrEqual(2 + 5);

      visibility = "hidden";
      const hiddenFrom = fetcher.mock.calls.length;
      await act(async () => { await vi.advanceTimersByTimeAsync(10 * 60_000); });
      expect(fetcher).toHaveBeenCalledTimes(hiddenFrom);
    } finally {
      visibilitySpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it("ignores an old business count that resolves after switching workspaces", async () => {
    const oldViewedAt = new Date(Date.now() - 60_000).toISOString();
    localStorage.setItem("lead-viewed:owner:business-a", oldViewedAt);
    localStorage.setItem("lead-viewed:owner:business-b", new Date().toISOString());
    let finishOld!: (response: Response) => void;
    let oldSignal: AbortSignal | undefined;
    vi.stubGlobal("fetch", vi.fn((url: string, options: RequestInit) => {
      if (new URL(url, "http://localhost").searchParams.get("since") === oldViewedAt) {
        oldSignal = options.signal as AbortSignal;
        return new Promise<Response>(resolve => { finishOld = resolve; });
      }
      return Promise.resolve(Response.json({ count: 0 }));
    }));
    const shell = (businessId: string) => <WorkspaceShell labels={en.shell} email={null} businessName="Fixture" ownerId="owner" businessId={businessId}><p>Workspace</p></WorkspaceShell>;
    const view = render(shell("business-a"));
    await waitFor(() => expect(oldSignal).toBeDefined());
    view.rerender(shell("business-b"));
    expect(oldSignal?.aborted).toBe(true);
    await act(async () => finishOld(Response.json({ count: 7 })));
    expect(within(screen.getByRole("navigation", { name: "Workspace navigation" })).queryByText("7")).toBeNull();
  });

  it.each(["mouseEnter", "focus", "touchStart"] as const)("enables full destination prefetch on %s while leaving other links at their default", (event) => {
    render(<Nav labels={en.shell} />);
    const link = screen.getByRole("link", { name: "Campaigns" });
    expect(link).toHaveAttribute("data-prefetch", "null");
    fireEvent[event](link);
    fireEvent.focus(link);
    expect(link).toHaveAttribute("data-prefetch", "true");
    expect(screen.getByRole("link", { name: "Review" })).toHaveAttribute("data-prefetch", "null");
  });

  it("does not warm the current section", () => {
    render(<Nav labels={en.shell} />);
    fireEvent.mouseEnter(screen.getByRole("link", { name: "Home" }));
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("data-prefetch", "null");
  });

  it("acknowledges pending navigation without changing the link label or icon dimensions", () => {
    linkState.pending = true;
    render(<Nav labels={en.shell} />);
    const link = screen.getByRole("link", { name: "Home" });
    expect(screen.getByText("Home")).toHaveAttribute("aria-busy", "true");
    expect(link.querySelector("svg")).toHaveClass("h-4", "w-4", "animate-spin");
  });

  it("links to every section of the app", () => {
    render(<Nav labels={en.shell} />);
    const expected: [string, string][] = [
      ["Home", "/dashboard"],
      ["Create ads", "/create"],
      ["Your business", "/brand"],
      ["Review", "/studio"],
      ["Campaigns", "/campaigns"],
      ["Enquiries", "/leads"],
      ["Photos", "/assets"],
      ["Settings", "/settings"],
    ];
    for (const [label, href] of expected) {
      expect(screen.getByRole("link", { name: label })).toHaveAttribute(
        "href",
        href,
      );
    }
  });

  it("highlights only the current section", () => {
    pathname.mockReturnValue("/campaigns");
    render(<Nav labels={en.shell} />);
    expect(screen.getByRole("link", { name: "Campaigns" })).toHaveClass(ACTIVE);
    expect(screen.getByRole("link", { name: "Campaigns" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveClass(ACTIVE);
  });

  it("keeps the section highlighted on nested routes", () => {
    pathname.mockReturnValue("/campaigns/abc123");
    render(<Nav labels={en.shell} />);
    expect(screen.getByRole("link", { name: "Campaigns" })).toHaveClass(ACTIVE);
  });

  it("does not highlight a section that merely shares a prefix", () => {
    // "/create" must not light up "/campaigns" (or vice versa).
    pathname.mockReturnValue("/create");
    render(<Nav labels={en.shell} />);
    expect(screen.getByRole("link", { name: "Create ads" })).toHaveClass(ACTIVE);
    expect(screen.getByRole("link", { name: "Campaigns" })).not.toHaveClass(
      ACTIVE,
    );
  });

  it("switches to a horizontal layout for the mobile header", () => {
    const { container } = render(<Nav orientation="horizontal" labels={en.shell} />);
    expect(container.querySelector("nav")).toHaveClass("flex-row");
    expect(screen.getByRole("link", { name: "Create ads" })).toHaveClass(
      "text-slate-600",
    );
    expect(screen.getByRole("navigation")).toHaveAttribute(
      "aria-label",
      "Workspace navigation",
    );
  });
});

describe("Help on WhatsApp (#796)", () => {
  it("builds the chat link from the support number, pre-typed with the business, and hides it without a number", async () => {
    const { supportWhatsAppUrl } = await import("@/lib/support");
    expect(supportWhatsAppUrl("+91 70097 64842", "Solaride")).toBe("https://wa.me/917009764842?text=AdBrain%20help%3A%20Solaride");
    expect(supportWhatsAppUrl("", "Solaride")).toBeNull();
    expect(supportWhatsAppUrl("12345", "Solaride")).toBeNull();
    expect(supportWhatsAppUrl("917009764842", null)).toContain("my%20workspace");
  });

  it("shows the link in the sidebar and the phone menu only when a number is set", () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ count: 0 })));
    const url = "https://wa.me/917009764842?text=AdBrain%20help%3A%20Fixture";
    const view = render(<WorkspaceShell labels={en.shell} email={null} businessName="Fixture" ownerId="owner" businessId="business" supportUrl={url}><p>Workspace</p></WorkspaceShell>);
    const links = screen.getAllByRole("link", { name: "Help on WhatsApp", hidden: true });
    expect(links.length).toBeGreaterThanOrEqual(1);
    for (const link of links) {
      expect(link).toHaveAttribute("href", url);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    view.rerender(<WorkspaceShell labels={en.shell} email={null} businessName="Fixture" ownerId="owner" businessId="business"><p>Workspace</p></WorkspaceShell>);
    expect(screen.queryByRole("link", { name: "Help on WhatsApp", hidden: true })).toBeNull();
  });

  it("#1166: the first screen after sign-up names itself 'Get started', not 'Workspace'", () => {
    pathname.mockReturnValue("/onboarding");
    render(<WorkspaceShell labels={en.shell} email={null} businessName="Fixture" ownerId="owner" businessId="business"><p>Onboarding</p></WorkspaceShell>);
    expect(screen.getByText("Get started", { selector: "strong" })).toBeInTheDocument();
    expect(screen.queryByText("Workspace", { selector: "strong" })).toBeNull();
  });
});

// #1877: with Hindi chosen, the app bar and the menu use the CPO's words.
describe("Hindi app bar and menu (#1877)", () => {
  it("names the section and every menu item in Hindi", () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ count: 0 })));
    render(<WorkspaceShell email={null} businessName="Fixture" ownerId="owner" businessId="business" labels={namespaceMessages("hi", "shell")}><p>Workspace</p></WorkspaceShell>);
    expect(screen.getByRole("banner")).toHaveTextContent("होम");
    const menu = within(screen.getByRole("complementary", { name: "मुख्य साइडबार" })).getByRole("navigation", { name: "वर्कस्पेस के पेज" });
    expect(within(menu).getAllByRole("link").map((link) => link.textContent)).toEqual(["होम", "विज्ञापन बनाएँ", "विज्ञापन जाँचें", "कैंपेन", "पूछताछ", "बिज़नेस", "फ़ोटो", "सेटिंग"]);
  });

  // #1438: the rest of the shell (account, sign-out, legal links, phone controls) follows the menu.
  it("says the account area, sign-out, legal links and phone controls in Hindi", () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ count: 0 })));
    render(<WorkspaceShell email={null} businessName={null} ownerId="owner" businessId={null} supportUrl="https://wa.me/910000000000" firstAd
      labels={namespaceMessages("hi", "shell")} locale="hi"><p>Workspace</p></WorkspaceShell>);
    const sidebar = within(screen.getByRole("complementary", { name: "मुख्य साइडबार" }));
    expect(sidebar.getByText("अपना बिज़नेस सेट करें")).toHaveAttribute("lang", "hi");
    expect(sidebar.getByText("आपका खाता")).toHaveAttribute("lang", "hi");
    expect(sidebar.getByRole("link", { name: "WhatsApp पर मदद" })).toHaveAttribute("lang", "hi");
    const legal = within(sidebar.getByRole("navigation", { name: "कानूनी" }));
    expect(legal.getAllByRole("link").map((link) => link.textContent)).toEqual(["गोपनीयता", "शर्तें", "डेटा हटाना"]);
    expect(screen.getByRole("link", { name: "सीधे वर्कस्पेस पर जाएँ" })).toHaveAttribute("href", "#workspace-main");
    expect(screen.getByRole("button", { name: "मेन्यू खोलें" })).toHaveAttribute("lang", "hi");
    expect(screen.getByRole("link", { name: "अपना पहला विज्ञापन पूरा करें" })).toHaveAttribute("href", "/create");
  });

  // #1895: the root <html lang> stays "en" (static pages, mostly English app); the Hindi parts say so themselves (WCAG 3.1.2).
  it("marks the Hindi menu words, section name and business label lang='hi', and nothing else", () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ count: 0 })));
    render(<WorkspaceShell email={null} businessName="Fixture" ownerId="owner" businessId="business" labels={namespaceMessages("hi", "shell")} locale="hi"><p>Workspace</p></WorkspaceShell>);
    const sidebar = screen.getByRole("complementary", { name: "मुख्य साइडबार" });
    const menu = within(sidebar).getByRole("navigation", { name: "वर्कस्पेस के पेज" });
    expect(menu).toHaveAttribute("lang", "hi");
    expect(within(menu).getAllByRole("link").map((link) => link.querySelector("[lang]")?.getAttribute("lang"))).toEqual(Array(8).fill("hi"));
    expect(within(screen.getByRole("banner")).getByText("होम")).toHaveAttribute("lang", "hi");
    expect(within(sidebar).getByText("बिज़नेस", { selector: "small" })).toHaveAttribute("lang", "hi");
    expect(within(sidebar).getByText("Fixture")).not.toHaveAttribute("lang");
    expect(screen.getByRole("main")).not.toHaveAttribute("lang");
  });

  it("adds no lang attribute in English", () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ count: 0 })));
    const { container } = render(<WorkspaceShell labels={en.shell} email={null} businessName="Fixture" ownerId="owner" businessId="business"><p>Workspace</p></WorkspaceShell>);
    expect(container.querySelector("[lang]")).toBeNull();
  });
});
