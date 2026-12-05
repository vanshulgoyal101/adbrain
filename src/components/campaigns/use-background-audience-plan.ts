"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { DraftInput } from "@/lib/campaign/connect-contracts";
import { fetchAudiencePlan, needsAudiencePlan, type AudiencePlanReply } from "@/lib/campaign/audience-plan";
import { audiencePlanKey } from "@/lib/campaign/campaigns-memory";

const BACKGROUND_PLAN_DELAY_MS = 1500;
const MAX_BACKGROUND_PLANS = 3;

type Options = {
  /** Key of the plan the composer would need now; null when none is wanted. */
  planKey: string | null;
  pilotLimitError: unknown;
  goal: DraftInput["goal"];
  /** False while a prepare or an unresolved recovery owns the composer. */
  canStart: () => boolean;
  /** The composer's current draft input; throws while it is incomplete. */
  buildInput: () => DraftInput;
};

// #366: plan the audience in the background once ads are chosen, so Prepare usually doesn't wait for the AI.
export function useBackgroundAudiencePlan({ planKey, pilotLimitError, goal, canStart, buildInput }: Options) {
  const planRef = useRef<{ key: string; reply: Promise<AudiencePlanReply>; controller: AbortController } | null>(null);
  const startedRef = useRef(0);
  const keyFor = (input: DraftInput) => audiencePlanKey({ ...input, goal });
  const start = useEffectEvent(() => {
    if (!canStart() || startedRef.current >= MAX_BACKGROUND_PLANS) return;
    let input: DraftInput;
    try {
      input = buildInput();
    } catch {
      return;
    }
    const key = keyFor(input);
    if (!needsAudiencePlan(input) || planRef.current?.key === key) return;
    startedRef.current += 1;
    planRef.current?.controller.abort();
    const controller = new AbortController();
    const reply = fetchAudiencePlan((...args) => fetch(...args), input, controller.signal);
    reply.catch(() => {});
    planRef.current = { key, reply, controller };
  });
  useEffect(() => {
    if (!planKey) return;
    const timer = window.setTimeout(start, BACKGROUND_PLAN_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [planKey]);
  useEffect(() => {
    if (!pilotLimitError) return;
    planRef.current?.controller.abort();
    planRef.current = null;
  }, [pilotLimitError]);
  useEffect(() => () => planRef.current?.controller.abort(), []);

  /** The background reply for exactly this input, used once; null if there is none or it failed. */
  return function takeBackgroundPlan(input: DraftInput, signal: AbortSignal): Promise<AudiencePlanReply | null> | null {
    const planned = planRef.current;
    if (!planned) return null;
    planRef.current = null;
    // A stale plan is stopped quietly; Prepare plans for itself.
    if (planned.key !== keyFor(input)) {
      planned.controller.abort();
      return null;
    }
    return Promise.race([
      planned.reply.catch(() => null),
      new Promise<null>((resolve) => signal.addEventListener("abort", () => resolve(null), { once: true })),
    ]).then((reply) => (reply?.response.ok ? reply : null));
  };
}
