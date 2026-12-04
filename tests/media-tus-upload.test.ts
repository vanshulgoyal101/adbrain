import { describe, expect, it } from "vitest";
import { TUS_CHUNK_BYTES, tusUpload } from "@/lib/media/tus-upload";

const target = { storageUrl: "https://x.supabase.co/storage/v1", bucket: "media-video", path: "b/1.mp4", token: "signed-token", mime: "video/mp4" };
const upload = "https://x.supabase.co/storage/v1/upload/resumable/sign/abc";
const blob = (size: number) => new Blob([new Uint8Array(size)]);

/** A fake Storage: tracks the offset it holds and can drop one chunk's response after keeping its bytes. */
function storage(options: { loseResponseAt?: number; refuseCreate?: number } = {}) {
  const calls: { method: string; url: string; headers: Record<string, string> }[] = [];
  let held = 0;
  let lost = false;
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>));
    calls.push({ method: init?.method ?? "GET", url: String(input), headers });
    if (init?.method === "POST") return options.refuseCreate ? new Response("no", { status: options.refuseCreate }) : new Response(null, { status: 201, headers: { location: upload } });
    if (init?.method === "HEAD") return new Response(null, { status: 200, headers: { "upload-offset": String(held) } });
    const size = (init!.body as Blob).size;
    held = Number(headers["Upload-Offset"]) + size;
    if (options.loseResponseAt === Number(headers["Upload-Offset"]) && !lost) { lost = true; throw new TypeError("network lost"); }
    return new Response(null, { status: 204, headers: { "upload-offset": String(held) } });
  }) as typeof fetch;
  return { calls, impl, held: () => held };
}

describe("resumable video upload over the signed TUS route (#2820)", () => {
  it("creates on the signed route with only the token as credential, then sends 6 MiB chunks", async () => {
    const fake = storage();
    await tusUpload(target, blob(TUS_CHUNK_BYTES + 10), fake.impl);
    expect(fake.held()).toBe(TUS_CHUNK_BYTES + 10);
    expect(fake.calls[0]).toMatchObject({ method: "POST", url: "https://x.supabase.co/storage/v1/upload/resumable/sign" });
    expect(fake.calls[0]!.headers["x-signature"]).toBe("signed-token");
    expect(fake.calls[0]!.headers["Upload-Metadata"]).toContain(`bucketName ${btoa("media-video")}`);
    expect(fake.calls.every((call) => !("authorization" in call.headers) && !("Authorization" in call.headers))).toBe(true);
    expect(fake.calls.filter((call) => call.method === "PATCH").map((call) => call.headers["Upload-Offset"])).toEqual(["0", String(TUS_CHUNK_BYTES)]);
  });

  it("resumes from Storage's offset after a lost response instead of resending the file", async () => {
    const fake = storage({ loseResponseAt: 0 });
    await tusUpload(target, blob(TUS_CHUNK_BYTES * 2), fake.impl);
    expect(fake.held()).toBe(TUS_CHUNK_BYTES * 2);
    expect(fake.calls.some((call) => call.method === "HEAD")).toBe(true);
    expect(fake.calls.filter((call) => call.method === "PATCH").map((call) => call.headers["Upload-Offset"])).toEqual(["0", String(TUS_CHUNK_BYTES)]);
  });

  it("fails at once when Storage refuses the token, and never follows another host", async () => {
    await expect(tusUpload(target, blob(5), storage({ refuseCreate: 403 }).impl)).rejects.toThrow("refused");
    const foreign = (async () => new Response(null, { status: 201, headers: { location: "https://evil.example/u" } })) as unknown as typeof fetch;
    await expect(tusUpload(target, blob(5), foreign)).rejects.toThrow("unexpected upload address");
  });
});
