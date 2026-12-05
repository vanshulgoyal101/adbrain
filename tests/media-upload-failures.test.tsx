// @vitest-environment jsdom
// #3243 (#1226): upload failures in the owner's language: too big, wrong type, server error, offline.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { MediaLibrary } from "@/components/media-library";
import { megabytes, type Codec } from "@/lib/media/client-upload";
import { MEDIA_MAX_BYTES } from "@/lib/media/rules";

vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const RAW = "TypeError: Cannot read properties of undefined (reading 'bucket') at sign.ts:88";
const codec: Codec = async (file) => ({
  blob: new Blob([file.name === "big.jpg" ? new Uint8Array(MEDIA_MAX_BYTES + 1) : file.name], { type: "image/jpeg" }),
  width: 1080,
  height: 1350,
});
const asset = (id: string) => ({ id, kind: "image", name: id, tags: [], width: 1080, height: 1350, bytes: 1, durationMs: null, fit: { level: "ready", ratio: "4:5", message: "ok" }, url: `https://img.example/${id}.jpg`, createdAt: "2026-08-20T10:00:00.000Z" });

afterEach(cleanup);

describe.each([["en", en], ["hi", hi]] as const)("Upload failures (%s, #3243)", (locale, messages) => {
  const u = messages.media.upload;
  const fill = (text: string, values: Record<string, string>) => Object.entries(values).reduce((out, [k, v]) => out.replace(`{${k}}`, v), text);

  it("each of the four failures shows one sentence with its fix, keeps the good upload, and leaves no progress behind", async () => {
    const fetcher = vi.fn<typeof fetch>(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { name?: string };
      if (body.name === "off") throw new TypeError("Failed to fetch");
      if (body.name === "boom") return json(500, { error: RAW });
      if (String(_url).endsWith("/sign")) return json(200, { ok: true, duplicate: false, id: "m1", bucket: "media", path: "p", token: "t" });
      return json(200, { ok: true, asset: asset("m1") });
    });
    render(<MediaLibrary words={{ locale, messages: messages.media } as never} business={{ id: "b1", vertical: null }} media={[]} creatives={[]} brandAssets={[]} consented startOpen
      deps={{ fetch: fetcher, uploadToSignedUrl: vi.fn(async () => ({ error: null })) }} codec={codec} />);
    const sheet = screen.getByRole("dialog", { name: u.title });
    const files = [["good.jpg", "image/jpeg"], ["big.jpg", "image/jpeg"], ["note.gif", "image/gif"], ["boom.jpg", "image/jpeg"], ["off.jpg", "image/jpeg"]]
      .map(([name, type]) => new File(["x"], name, { type }));
    fireEvent.change(within(sheet).getByLabelText(u.choose), { target: { files } });
    await waitFor(() => expect(within(sheet).queryAllByText(u.checking)).toHaveLength(0), { timeout: 5000 });

    const sizes = { size: megabytes(MEDIA_MAX_BYTES + 1), max: megabytes(MEDIA_MAX_BYTES) };
    expect(within(sheet).getByText(fill(u.tooBig, sizes))).toBeInTheDocument();
    expect(within(sheet).getByText(u.format)).toBeInTheDocument();

    fireEvent.click(within(sheet).getAllByRole("button").find((b) => /3/.test(b.textContent ?? "") && !/Close|बंद/.test(b.textContent ?? ""))!);
    await waitFor(() => expect(within(sheet).getByText(u.added)).toBeInTheDocument(), { timeout: 5000 });
    await waitFor(() => expect(within(sheet).getAllByText(u.failed)).toHaveLength(2), { timeout: 5000 });

    expect(within(sheet).queryByText(u.uploading)).toBeNull();
    expect(within(sheet).queryByText(u.queued)).toBeNull();
    expect(within(sheet).getAllByRole("button", { name: u.tryAgain })).toHaveLength(2);
    expect(sheet.textContent).not.toContain("TypeError");
    expect(sheet.textContent).not.toContain("Failed to fetch");
    expect(sheet.textContent).not.toContain("sign.ts");
    expect(within(sheet).queryByRole("progressbar")).toBeNull();
  });
});
