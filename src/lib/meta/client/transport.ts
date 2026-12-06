import { createHmac } from "node:crypto";
import { GRAPH } from "@/lib/meta/graph-version";
import { graphEndpoint, graphEntity, graphErrorCode, graphOutcome } from "../graph-event";
import { recordProductEvent } from "@/lib/observability/logger";
import { ConnectionAccessError } from "../connection-access-error";
import { MetaError, MetaThrottledError, isThrottleCode, throttleWaitMs, transientReadFailure } from "../errors";
import { metaErrorMessage, type GraphErrorBody } from "./error-messages";

const THROTTLE_DEFAULT_MS = 15 * 60_000;
const GET_RETRY_DELAY_MS = 500;

export interface TransportContext {
  accessToken: string;
  executionSignal?: AbortSignal;
  writes: "all" | "pause-only";
}

/** #1324: a validate_only check or a plain pause; the only writes a smoke-owned business may send. */
function readOnlyOrPause(form: Record<string, string> | undefined): boolean {
  if (!form) return false;
  if (/"validate_only"/.test(form.execution_options ?? "")) return true;
  return Object.keys(form).length === 1 && form.status === "PAUSED";
}


export async function graph<T>(ctx: TransportContext, 
  path: string,
  opts: {
    method?: string;
    token?: string;
    form?: Record<string, string>;
    signal?: AbortSignal;
    /** #3374: this GET may also repeat once after a timeout without a job deadline; the caller bounds its own time. */
    retryTimeout?: boolean;
  } = {},
): Promise<T> {
  const method = opts.method ?? "GET";
  try {
    return await graphOnce<T>(ctx, path, method, opts);
  } catch (error) {
    // #1199: a read is safe to repeat, so one failed GET (network, 5xx) gets one more try. Writes never repeat
    // (they may have been done), nor does a call the caller or the route's budget stopped. A timeout already
    // spent 15 s, so it repeats only under a job deadline (the launch worker) or when the caller opts in (#3374); a 60 s route without one could be
    // killed mid-write (Reviewer on #1204).
    const stopped = Boolean(opts.signal?.aborted || ctx.executionSignal?.aborted);
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    if (method !== "GET" || stopped || !transientReadFailure(error) || (timedOut && !ctx.executionSignal && !opts.retryTimeout)) throw error;
    await new Promise((resolve) => setTimeout(resolve, GET_RETRY_DELAY_MS));
    return graphOnce<T>(ctx, path, method, opts);
  }
}

async function graphOnce<T>(ctx: TransportContext, 
  path: string,
  method: string,
  opts: { token?: string; form?: Record<string, string>; signal?: AbortSignal },
): Promise<T> {
  const token = opts.token ?? ctx.accessToken;
  const signal = AbortSignal.any([
    AbortSignal.timeout(15_000),
    ...(opts.signal ? [opts.signal] : []),
    ...(ctx.executionSignal ? [ctx.executionSignal] : []),
  ]);
  signal.throwIfAborted();

  if (ctx.writes === "pause-only" && method !== "GET" && !readOnlyOrPause(opts.form)) {
    throw new ConnectionAccessError("FORBIDDEN", "The test account can only check and pause on this Meta ad account.");
  }

  const started = performance.now();
  let reply: { status: number; body: unknown };
  try {
    reply = await send(path, method, token, opts.form, signal);
  } catch (error) {
    recordCall(path, method, started, error instanceof MetaError ? error.status : undefined, error);
    throw error;
  }
  recordCall(path, method, started, reply.status, null);
  return reply.body as T;
}

/** #451 L2: one product event per Graph call; endpoint template, status, Meta code and latency only. */
function recordCall(path: string, method: string, started: number, status: number | undefined, error: unknown) {
  try {
    const endpoint = graphEndpoint(path);
    recordProductEvent({
      kind: "system", name: "meta.graph", outcome: graphOutcome(error), durationMs: Math.round(performance.now() - started),
      attributes: {
        route: endpoint, method: method as "GET" | "POST" | "DELETE", entityType: graphEntity(endpoint),
        ...(status !== undefined && status >= 100 && status <= 599 ? { status } : {}),
        ...(error ? { errorCode: graphErrorCode(error) } : {}),
      },
    });
  } catch {}
}

async function send(path: string, method: string, token: string, form: Record<string, string> | undefined, signal: AbortSignal) {
  // #1649: the token rides in the Authorization header (never a URL or form body, which land in access logs), with
  // `appsecret_proof` so Meta's 'Require app secret' can make a stolen token alone useless.
  const secret = process.env.META_APP_SECRET;
  const proof = secret ? createHmac("sha256", secret).update(token).digest("hex") : null;
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  let res: Response;
  if (method === "POST") {
    const body = new URLSearchParams({ ...(form ?? {}), ...(proof ? { appsecret_proof: proof } : {}) });
    res = await fetch(`${GRAPH}/${path}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal,
    });
  } else {
    const query = proof ? `${path.includes("?") ? "&" : "?"}appsecret_proof=${proof}` : "";
    res = await fetch(`${GRAPH}/${path}${query}`, { method, headers, signal, cache: "no-store" });
  }

  const json: unknown = await res.json().catch(() => ({}));
  const graphError = json && typeof json === "object" && "error" in json ? json.error : undefined;
  if (!res.ok || graphError) {
    const err = graphError && typeof graphError === "object" ? graphError as GraphErrorBody : undefined;
    const details = { userTitle: err?.error_user_title, fbtraceId: err?.fbtrace_id, path: graphEndpoint(path) };
    if (res.status === 429 || isThrottleCode(err?.code)) {
      throw new MetaThrottledError(metaErrorMessage(err, res.status), res.status, err?.code, err?.error_subcode,
        err?.code === 4 ? "app" : err?.code === 32 ? "page" : "account", throttleWaitMs(res.headers) ?? THROTTLE_DEFAULT_MS, details);
    }
    throw new MetaError(metaErrorMessage(err, res.status), res.status, err?.code, err?.error_subcode, details);
  }
  return { status: res.status, body: json as unknown };
}

