"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { z } from "zod";
import { useNotices } from "@/i18n/notices";
import { useMounted } from "@/lib/use-mounted";
import type { Business, Creative } from "@/lib/types";

z.config({ jitless: true });

const studioGenerationSchema = z.object({ generationId: z.string().uuid(), count: z.number().int().min(1).max(6) });
type StudioGeneration = z.infer<typeof studioGenerationSchema>;

/** Makes ads and recovers a request the owner left mid-way; its intent survives a reload in localStorage. */
export function useStudioGeneration({ business, brief, count, language, format, setItems, setFilter, setSearch, setSelectedId, setError }: {
  business: Business;
  brief: string;
  count: number;
  language: string;
  format: string;
  setItems: Dispatch<SetStateAction<Creative[]>>;
  setFilter: (filter: "all" | "draft" | "approved") => void;
  setSearch: (search: string) => void;
  setSelectedId: (id: string | null) => void;
  setError: (message: string | null) => void;
}) {
  const tn = useNotices();
  const [generating, setGenerating] = useState(false);
  const [pendingGeneration, setPendingGeneration] = useState<StudioGeneration | null>(null);
  const generationInFlight = useRef(false);
  const generationMounted = useRef(true);
  const generationKey = `adbrain:studio-generation:${business.id}`;
  const mounted = useMounted();
  const [restoredGenerationKey, setRestoredGenerationKey] = useState<string | null>(null);

  if (mounted && restoredGenerationKey !== generationKey) {
    setRestoredGenerationKey(generationKey);
    try {
      const stored = localStorage.getItem(generationKey);
      setPendingGeneration(stored ? studioGenerationSchema.parse(JSON.parse(stored)) : null);
    } catch {
      setError(tn("studio.storageBlocked"));
    }
  }

  useEffect(() => {
    generationMounted.current = true;
    return () => { generationMounted.current = false; };
  }, [generationKey]);

  async function generate(e?: React.FormEvent, more?: { brief: string; count: number }) {
    e?.preventDefault();
    if (generationInFlight.current) return;
    const runBrief = more?.brief ?? brief;
    const runCount = more?.count ?? count;
    generationInFlight.current = true;
    setError(null);
    let intent: StudioGeneration | null = pendingGeneration;

    function acceptResults(creatives: Creative[]) {
      if (!generationMounted.current) return;
      setItems(previous => [...new Map([...creatives, ...previous].map(creative => [creative.id, creative])).values()]);
      if (creatives.length) {
        setFilter("all");
        setSearch("");
        setSelectedId(creatives[0].id);
      }
    }

    function clearIntent() {
      if (!intent) return;
      const completedIntent = intent;
      const stored = localStorage.getItem(generationKey);
      if (stored) {
        const storedIntent = studioGenerationSchema.parse(JSON.parse(stored));
        if (storedIntent.generationId !== completedIntent.generationId || storedIntent.count !== completedIntent.count) return;
        localStorage.removeItem(generationKey);
      }
      if (generationMounted.current) setPendingGeneration(current =>
        current?.generationId === completedIntent.generationId && current.count === completedIntent.count ? null : current);
    }

    async function recover(message = "Generation result is not confirmed. Check your connection, then check saved results. No new generation was started.") {
      if (!intent) return;
      try {
        const response = await fetch(`/api/creatives/generate?businessId=${encodeURIComponent(business.id)}&generationId=${encodeURIComponent(intent.generationId)}&expectedCount=${intent.count}`, {
          cache: "no-store", signal: AbortSignal.timeout(10_000),
        });
        if (response.status === 404) {
          clearIntent();
          message = "No generation was started. You can generate ads again.";
        }
        if (response.ok) {
          const result = await response.json() as { status?: string; creatives?: Creative[] };
          acceptResults(result.creatives ?? []);
          // #1407: 'ended' is a batch that finished short; the notice above says how many couldn't be made.
          if (result.status === "ended" || (result.status === "complete" && (result.creatives?.length ?? 0) >= intent.count)) {
            clearIntent();
            return;
          }
          if (result.status === "failed") {
            clearIntent();
            message = "Generation failed before a result was saved. You can start a new request.";
          } else if (result.status === "unresolved") {
            message = "Generation outcome is unresolved. Saved ads are shown; do not retry this request until it is reviewed.";
          } else if (result.creatives?.length) message = "Some ads are saved. The remaining results are not confirmed; no new generation was started.";
        }
      } catch {
        if (!generationMounted.current) return;
      }
      if (generationMounted.current) setError(message);
    }

    try {
      try {
        const stored = localStorage.getItem(generationKey);
        if (stored) intent = studioGenerationSchema.parse(JSON.parse(stored));
        if (!intent) {
          if (!runBrief.trim()) {
            setError(tn("studio.describeAd"));
            return;
          }
          intent = { generationId: crypto.randomUUID(), count: runCount };
          localStorage.setItem(generationKey, JSON.stringify(intent));
        } else {
          setPendingGeneration(intent);
          setGenerating(true);
          await recover();
          return;
        }
      } catch {
        setError(tn("studio.storageBlocked"));
        return;
      }
      setPendingGeneration(intent);
      setGenerating(true);
      const res = await fetch("/api/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          brief: runBrief,
          sourceFacts: [runBrief.trim()],
          count: runCount,
          generationId: intent.generationId,
          language,
          format,
        }),
      });
      const data = (await res.json()) as {
        creatives?: Creative[];
        error?: string;
        failures?: { angle: string; error: string }[];
      };
      if (!res.ok) {
        if ([400, 401, 403, 404, 409, 422, 429].includes(res.status)) {
          clearIntent();
          setError(data.error ?? tn("studio.startFailed"));
        } else await recover(data.error);
        return;
      }
      acceptResults(data.creatives ?? []);
      if (!data.creatives?.length) {
        await recover();
        return;
      }
      clearIntent();
      if (data.failures?.length) setError(`${data.creatives?.length ?? 0} ads saved; ${data.failures.length} failed. ${data.failures.map((failure) => `${failure.angle}: ${failure.error}`).join(" ")}`);
    } catch {
      await recover();
    } finally {
      generationInFlight.current = false;
      if (generationMounted.current) setGenerating(false);
    }
  }

  return { generating, pendingGeneration, generate };
}
