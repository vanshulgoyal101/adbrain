// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

// #3273 (#1226): a signed-in empty account to its first Create draft, counted in owner actions.
// Before: five typed fields + Continue = 6. After (website autofill): the link + Fill + Continue = 3.
const mocks = vi.hoisted(() => ({ push: vi.fn(), saveSetupBusiness: vi.fn(), saveAdLanguage: vi.fn(async () => ({ ok: true })) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

const FOUND = { name: "Solaride", vertical: "Solar panels", locations: ["Jaipur"], offers: ["Free survey"], phone: "9876543210" };
const TYPED = { "setup-name": "Solaride", "setup-vertical": "Solar panels", "setup-locations": "Jaipur", "setup-offer": "Free survey", "setup-phone": "9876543210" };

describe.each([["en", en.setup], ["hi", hi.setup]] as const)("first draft from an empty account (%s, #3273)", (locale, messages) => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.doMock("@/app/(app)/brand/actions", () => ({ saveSetupBusiness: mocks.saveSetupBusiness, saveAdLanguage: mocks.saveAdLanguage }));
    mocks.saveSetupBusiness.mockImplementation(async (id: string | null) => ({ ok: true, id: id ?? "b-new", usable: true }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  async function open() {
    const { SetupBusinessStep } = await import("@/components/setup-business-step");
    const view = render(<SetupBusinessStep business={null} words={{ locale, messages }} />);
    return view.container;
  }
  const field = (root: HTMLElement, id: string) => root.querySelector<HTMLInputElement>(`#${id}`)!;
  const continueButton = () => within(screen.getByRole("navigation", { name: /./ })).getAllByRole("button").find((button) => !/^(Back|वापस)/.test(button.textContent ?? ""))!;

  it("asks for exactly five required fields; the ad language and selling point are optional", async () => {
    const root = await open();
    const required = Object.keys(TYPED);
    for (const id of required) expect(field(root, id)).toBeInTheDocument();
    expect(root.querySelectorAll("input:not([type=radio]):not([type=url]), textarea").length - required.length).toBeLessThanOrEqual(1);
    expect(field(root, "setup-usp")).not.toBeRequired();
    // Continue with nothing typed stays on the step.
    await act(async () => fireEvent.click(continueButton()));
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("before: typing the five fields and Continue is 6 actions", async () => {
    const root = await open();
    let actions = 0;
    for (const [id, value] of Object.entries(TYPED)) { fireEvent.change(field(root, id), { target: { value } }); actions++; }
    await act(async () => fireEvent.click(continueButton()));
    actions++;
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/create"));
    expect(actions).toBe(6);
  });

  it("after: the website link, Fill and Continue is 3 actions, with nothing else asked", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ extraction: FOUND })));
    const root = await open();
    let actions = 0;
    fireEvent.change(field(root, "setup-website"), { target: { value: "solaride.in" } });
    actions++;
    const fill = field(root, "setup-website").parentElement!.querySelector("button")!;
    await act(async () => fireEvent.click(fill));
    actions++;
    await waitFor(() => expect(field(root, "setup-vertical")).toHaveValue("Solar panels"));
    for (const [id, value] of Object.entries(TYPED)) expect(field(root, id)).toHaveValue(value);
    await act(async () => fireEvent.click(continueButton()));
    actions++;
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/create"));
    expect(actions).toBe(3);
  });
});
