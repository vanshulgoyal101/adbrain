import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { observeRoute } from "@/lib/observability/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { alertCommand, inboundTexts, replyChoice, validWebhookSignature } from "@/lib/alerts/owner-alerts";
import { supabaseAlertStore } from "@/lib/alerts/alert-store";
import { ownerAlertsConfig, recategorisedTemplates, sendText } from "@/lib/alerts/sender";
import { helpText, ownerLanguage, replyConfirmation, resultsText } from "@/lib/alerts/reply-text";

export const runtime = "nodejs";
/** #3279: Meta documents payloads up to 3 MB; anything over 4 MiB is refused before it is signed. */
const MAX_BODY_BYTES = 4 * 1024 * 1024;

/** #701: Meta's subscribe handshake for AdBrain's alerts number. */
export const GET = observeRoute("/api/whatsapp/webhook", "GET", async (request: Request) => {
  const params = new URL(request.url).searchParams;
  const token = getEnv().WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (token && params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === token) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200, headers: { "content-type": "text/plain" } });
  }
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
});

/**
 * #701: messages to AdBrain's alerts number. "START <code>" confirms an owner's number for alerts;
 * "STOP" or "बंद" turns them off. #2908: "1" or "2" quoting a lead alert marks that lead real or not real. Anything else is ignored. Message text is never logged.
 * #1139: a template Meta moves (or will move) out of UTILITY is blocked, so no alert goes out on it.
 */
export const POST = observeRoute("/api/whatsapp/webhook", "POST", async (request: Request) => {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  if (!validWebhookSignature(raw, request.headers.get("x-hub-signature-256"), getEnv().META_APP_SECRET)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }
  let body: unknown = null;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: true }); }
  const admin = createAdminClient();
  const store = supabaseAlertStore(admin as unknown as Parameters<typeof supabaseAlertStore>[0]);
  for (const { template, category } of recategorisedTemplates(body)) {
    try { await store.blockTemplate(template, category); } catch {
      return NextResponse.json({ error: "Template block could not be recorded." }, { status: 503 });
    }
  }
  for (const message of inboundTexts(body, getEnv().ALERTS_WHATSAPP)) {
    const choice = message.replyTo ? replyChoice(message.text) : null;
    if (choice && message.replyTo) {
      const { data, error } = await admin.rpc("owner_alert_reply", { p_phone: message.from, p_reply_to: message.replyTo, p_choice: choice });
      if (error) return NextResponse.json({ error: "Reply could not be recorded." }, { status: 503 });
      const config = ownerAlertsConfig();
      // #3308: the confirmation is in the owner's saved language (English when it can't be read).
      const known = typeof data === "string" && replyConfirmation(data) !== null;
      const language = known ? ownerLanguage((await admin.rpc("owner_alert_results", { p_phone: message.from })).data) ?? "en" : "en";
      const text = typeof data === "string" ? replyConfirmation(data, language) : null;
      // The lead is already updated; a failed confirmation must not make Meta retry the delivery.
      if (config && text) await sendText(config, { to: message.from, text, replyTo: message.replyTo }).catch(() => undefined);
      continue;
    }
    const command = alertCommand(message.text);
    if (!command) {
      // #3251: help only for a verified owner (the results read is null for any other number), in their saved language.
      const { data, error } = await admin.rpc("owner_alert_results", { p_phone: message.from });
      const language = error ? null : ownerLanguage(data);
      const config = ownerAlertsConfig();
      if (config && language) await sendText(config, { to: message.from, text: helpText(language) }).catch(() => undefined);
      continue;
    }
    if (command.kind === "results") {
      // #2908: a reply to the owner's own message, from stored enquiries only (no Meta call, ₹0 inside the window).
      const { data, error } = await admin.rpc("owner_alert_results", { p_phone: message.from });
      if (error) return NextResponse.json({ error: "Results could not be read." }, { status: 503 });
      const config = ownerAlertsConfig();
      const text = resultsText(data);
      if (config && text) await sendText(config, { to: message.from, text }).catch(() => undefined);
      continue;
    }
    const { error } = command.kind === "start"
      ? await admin.rpc("owner_alert_confirm", { p_code: command.code, p_phone: message.from })
      : await admin.rpc("owner_alert_stop", { p_phone: message.from });
    // A failure makes Meta retry the whole delivery; both functions are idempotent.
    if (error) return NextResponse.json({ error: "Alert opt-in could not be recorded." }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
});
