import { GRAPH } from "./graph-version";
import { appSecretProof } from "./appsecret-proof";

/** #3173: one POST to the WhatsApp Cloud API `messages` edge from AdBrain's alerts number. The Graph URL lives here, in the Meta adapter; callers own the payload and the outcome. */
export function postWhatsAppMessage(
  config: { phoneNumberId: string; token: string },
  body: unknown,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const proof = appSecretProof(config.token);
  return fetchImpl(`${GRAPH}/${config.phoneNumberId}/messages${proof ? `?appsecret_proof=${proof}` : ""}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
}
