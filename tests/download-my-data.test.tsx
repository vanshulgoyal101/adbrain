// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DownloadMyData } from "@/components/download-my-data";
import hi from "../messages/hi.json";

afterEach(() => vi.restoreAllMocks());

describe("#3349 Download my data", () => {
  it("fetches the file and saves it", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<DownloadMyData />);
    fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/api/my-data", { cache: "no-store" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when the download fails, with the server's words, and offers it again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "We couldn't prepare your data download. Try again." }), { status: 503 })));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<DownloadMyData />);
    fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't prepare your data download");
    expect(click).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Download my data" })).toBeEnabled();
  });

  it("says so when the network drops (Hindi)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    render(<DownloadMyData words={{ locale: "hi", messages: hi.settings } as never} />);
    fireEvent.click(screen.getByRole("button", { name: "मेरा डेटा डाउनलोड करें" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("आपका डेटा डाउनलोड तैयार नहीं हो सका");
  });
});
