// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceShell } from "@/components/workspace-shell";
import { unseenTitlePrefix } from "@/lib/use-unseen-title";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const pathname = vi.fn();
vi.mock("next/link", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/link")>(),
  default: ({ href, prefetch, ...props }: React.ComponentProps<"a"> & { prefetch?: boolean | null }) => <a href={href} data-prefetch={String(prefetch)} {...props} />,
  useLinkStatus: () => ({ pending: false }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));
vi.mock("@/components/sign-out-button", () => ({ SignOutButton: () => null }));

beforeEach(() => { pathname.mockReturnValue("/dashboard"); localStorage.clear(); document.title = "Enquiries"; });

const shell = (locale: "en" | "hi") => <WorkspaceShell labels={locale === "en" ? en.shell : hi.shell} locale={locale} email={null} businessName="Fixture" ownerId="owner" businessId="business"><p>Workspace</p></WorkspaceShell>;
const unseen = (count: number) => vi.stubGlobal("fetch", vi.fn(async () => Response.json({ count })));
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });

describe("tab title with unseen enquiries (#3325)", () => {
  it("prefix words", () => {
    expect(unseenTitlePrefix(0)).toBe("");
    expect(unseenTitlePrefix(1)).toBe("(1) ");
    expect(unseenTitlePrefix(99)).toBe("(99) ");
    expect(unseenTitlePrefix(100)).toBe("(99+) ");
  });

  it.each(["en", "hi"] as const)("shows (3), 99+ and nothing for 0 on the same cadence as the nav badge (%s)", async (locale) => {
    unseen(0);
    const view = render(shell(locale));
    await settle();
    expect(document.title).toBe("Enquiries");
    view.unmount();

    unseen(3);
    const three = render(shell(locale));
    await settle();
    expect(document.title).toBe("(3) Enquiries");
    three.unmount();
    expect(document.title).toBe("Enquiries");

    unseen(250);
    render(shell(locale));
    await settle();
    expect(document.title).toBe("(99+) Enquiries");
  });

  it("keeps the prefix when the page changes the title, and clears it when Enquiries opens", async () => {
    unseen(1);
    const view = render(shell("en"));
    await settle();
    expect(document.title).toBe("(1) Enquiries");
    act(() => { document.title = "Campaigns"; });
    await settle();
    expect(document.title).toBe("(1) Campaigns");
    expect(screen.getAllByText("1").length).toBeGreaterThan(0);

    pathname.mockReturnValue("/leads");
    view.rerender(shell("en"));
    await settle();
    expect(document.title).toBe("Campaigns");
  });
});
