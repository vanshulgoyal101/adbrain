/**
 * #2820: resumable upload of a video to the private bucket over TUS 1.0.0 on Supabase Storage's signed route
 * (`/upload/resumable/sign`). The server-issued signed-upload token goes in `x-signature`, so no session or
 * other credential reaches Storage and the token's single object path is the only thing it can write. Proven
 * against Storage 1.70.3 on a throwaway local stack: create, a half-sent PATCH, HEAD offset, resume, read-back.
 * An interrupted transfer resumes from Storage's recorded offset instead of restarting the file.
 */
const TUS = { "Tus-Resumable": "1.0.0" };
/** Supabase Storage requires every chunk but the last to be exactly 6 MiB. */
export const TUS_CHUNK_BYTES = 6 * 1024 * 1024;
const MAX_RETRIES = 4;

const b64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

export type TusTarget = { storageUrl: string; bucket: string; path: string; token: string; mime: string };

function failure(message: string, status?: number) {
  return Object.assign(new Error(message), { status });
}

/** Sends `blob` to the signed path; resolves when Storage holds every byte, rejects with the last error otherwise. */
export async function tusUpload(target: TusTarget, blob: Blob, fetchImpl: typeof fetch = fetch, signal?: AbortSignal): Promise<void> {
  const base = `${target.storageUrl.replace(/\/$/, "")}/upload/resumable/sign`;
  const auth = { ...TUS, "x-signature": target.token };
  const metadata = [["bucketName", target.bucket], ["objectName", target.path], ["contentType", target.mime], ["cacheControl", "3600"]]
    .map(([key, value]) => `${key} ${b64(value)}`).join(",");

  const created = await fetchImpl(base, { method: "POST", headers: { ...auth, "Upload-Length": String(blob.size), "Upload-Metadata": metadata }, signal });
  const location = created.headers.get("location");
  if (created.status !== 201 || !location) throw failure("Storage refused the upload.", created.status);
  // Storage returns its own absolute URL; never follow one to another host.
  if (new URL(location, base).origin !== new URL(base).origin) throw failure("Storage sent an unexpected upload address.");
  const upload = new URL(location, base).toString();

  let offset = 0;
  let failures = 0;
  while (offset < blob.size) {
    try {
      const end = Math.min(offset + TUS_CHUNK_BYTES, blob.size);
      const response = await fetchImpl(upload, {
        method: "PATCH",
        headers: { ...auth, "Upload-Offset": String(offset), "Content-Type": "application/offset+octet-stream" },
        body: blob.slice(offset, end),
        signal,
      });
      const next = Number(response.headers.get("upload-offset"));
      if (response.status !== 204 || !Number.isInteger(next) || next <= offset) throw failure("Storage did not take the chunk.", response.status);
      offset = next;
      failures = 0;
    } catch (caught) {
      const status = (caught as { status?: number }).status;
      const permanent = status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429;
      if (signal?.aborted || permanent || ++failures > MAX_RETRIES) throw caught;
      // Ask Storage how much it really has: a chunk can land even when its response is lost.
      const head = await fetchImpl(upload, { method: "HEAD", headers: auth, signal }).catch(() => null);
      const known = Number(head?.headers.get("upload-offset"));
      if (head?.status === 200 && Number.isInteger(known) && known >= 0 && known <= blob.size) offset = known;
    }
  }
}
