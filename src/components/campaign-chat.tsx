"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Loader2, RotateCcw, Send, SlidersHorizontal, Sparkles } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import type { Campaign } from "@/lib/types";
import { draftDtoSchema, websiteGoalSchema, type DraftDTO } from "@/lib/campaign/connect-contracts";
import { useSessionDraft } from "@/lib/use-session-draft";
import type { PlannerQuestion, PlannerAnswer as Answer, PlannerLLMResult } from "@/lib/campaign/planner";
import type { LeadDestination, WebsiteGoal, WhatsAppNumberSource } from "@/lib/types/campaign";
import { useNotices } from "@/i18n/notices";
import { CampaignChatTurns, type ChatDraft } from "@/components/campaign-chat/turns";
import { reviveSession, type ChatSession } from "@/components/campaign-chat/session";

type CampaignChatProps = {
  businessId: string;
  onStarted?: () => void;
  onCreated?: (campaign: Campaign) => void;
  onDraftReady?: (draft: DraftDTO) => void;
  onEditManually?: (goal: string) => void;
} & (
  | { destination: "website"; websiteGoal: WebsiteGoal; websiteDraftMismatch: string; whatsappNumber?: never; whatsappNumberSource?: never; whatsappNumberChoiceId?: never }
  | {
    destination?: Exclude<LeadDestination, "call" | "website">;
    websiteGoal?: never;
    websiteDraftMismatch?: never;
    /** The chosen mask or restored full number, retained exactly for Review. */
    whatsappNumber?: string;
    whatsappNumberSource?: WhatsAppNumberSource;
    whatsappNumberChoiceId?: string;
  }
);

export function CampaignChat(props: CampaignChatProps) {
  if (props.destination === "website" && !websiteGoalSchema.safeParse(props.websiteGoal).success) {
    return <Alert variant="error">{props.websiteDraftMismatch}</Alert>;
  }
  const identity = props.destination === "website"
    ? `${props.businessId}:website:${props.websiteGoal}`
    : `${props.businessId}:${props.destination ?? "whatsapp"}`;
  return <CampaignChatSession key={identity} {...props} />;
}

function CampaignChatSession(props: CampaignChatProps) {
  const tn = useNotices();
  const { businessId, destination = "whatsapp", whatsappNumber, whatsappNumberSource, whatsappNumberChoiceId, onStarted, onCreated, onDraftReady, onEditManually } = props;
  const sessionKey = `adbrain:campaign-chat:${businessId}${props.destination === "website" ? `:website:${props.websiteGoal}` : destination === "whatsapp" ? ":whatsapp" : ""}`;
  // Keeps the interview alive across tab changes; a finished one is discarded.
  const [session, setSession, clearSession] = useSessionDraft<ChatSession>(
    sessionKey,
    { goal: "", started: false, turns: [], collected: [] },
    reviveSession,
  );
  const { goal, started, turns, collected } = session;
  const setGoal = (v: string) => setSession((s) => ({ ...s, goal: v }));
  const [draft, setDraft] = useState<ChatDraft>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const sessionRef = useRef(session);
  const done = turns.at(-1)?.role === "summary";

  useLayoutEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => () => requestRef.current?.abort(), []);

  const activeQuestions =
    turns.length && turns[turns.length - 1].role === "questions" && !done && !session.handoff
      ? (turns[turns.length - 1] as { questions: PlannerQuestion[] }).questions
      : null;
  const answerable = (activeQuestions ?? []).filter((q) => q.id !== "note");

  async function send(goalText: string, answers: Answer[]) {
    if (requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    onStarted?.();
    setLoading(true);
    setError(null);
    setSession((current) => ({ ...current, collected: answers, pending: { goal: goalText, answers }, handoff: undefined }));
    try {
      const res = await fetch("/api/campaigns/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: goalText, answers, destination,
          ...(props.destination === "website" ? { websiteGoal: props.websiteGoal } : {}),
          ...(destination === "whatsapp" && whatsappNumber ? {
            whatsappNumber,
            ...(whatsappNumberSource ? { whatsappNumberSource } : {}),
            ...(whatsappNumberChoiceId ? { whatsappNumberChoiceId } : {}),
          } : {}),
        }),
        signal: controller.signal,
      });
      const data = (await res.json()) as {
        ready?: boolean;
        questions?: PlannerQuestion[];
        summary?: string;
        campaign?: Campaign;
        draft?: DraftDTO;
        error?: string;
        handoff?: PlannerLLMResult["handoff"];
      };
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setError(data.error ?? tn("campaignChat.planFailed"));
        return;
      }
      if (props.destination === "website" && data.ready === true) {
        const draft = draftDtoSchema.safeParse(data.draft);
        if (!draft.success || data.campaign || draft.data.input.businessId !== businessId
          || draft.data.input.destination !== "website"
          || (draft.data.input.websiteGoal ?? "visits") !== props.websiteGoal) {
          setError(props.websiteDraftMismatch);
          return;
        }
        data.draft = draft.data;
      }
      if ((data.ready === false && !data.handoff && !data.questions?.length)
        || (data.ready !== false && !(data.ready === true && (data.draft || data.campaign)))) {
        setError(tn("campaignChat.planIncomplete"));
        return;
      }
      setSession((s) => ({ ...s, collected: answers, pending: null }));
      if (data.ready === false && data.handoff) {
        setSession((current) => ({ ...current, collected: answers, pending: null, handoff: data.handoff }));
      } else if (data.ready === false) {
        setSession((s) => ({
          ...s,
          turns: [...s.turns, { role: "questions", questions: data.questions ?? [] }],
        }));
      } else if (data.ready) {
        const completed: ChatSession = {
          ...sessionRef.current,
          collected: answers,
          pending: null,
          turns: [...sessionRef.current.turns, { role: "summary", text: data.draft ? tn("campaignChat.draftSaved") : data.summary ?? tn("campaignChat.created") }],
        };
        setSession(completed);
        try { sessionStorage.setItem(sessionKey, JSON.stringify(completed)); }
        catch { clearSession(); }
        if (data.draft) onDraftReady?.(data.draft);
        else if (data.campaign) onCreated?.(data.campaign);
      }
    } catch {
      if (!controller.signal.aborted) {
        setError(tn("campaignChat.planOffline"));
      }
    } finally {
      if (!controller.signal.aborted) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  function start() {
    const g = goal.trim();
    if (!g) return;
    setSession((s) => ({
      ...s,
      started: true,
      turns: [{ role: "user", text: g }],
    }));
    send(g, []);
  }

  function togglePick(q: PlannerQuestion, option: string) {
    setDraft((d) => {
      const cur = d[q.id] ?? { picked: [], text: "" };
      let picked: string[];
      if (q.type === "multi") {
        picked = cur.picked.includes(option)
          ? cur.picked.filter((o) => o !== option)
          : [...cur.picked, option];
      } else {
        picked = cur.picked.includes(option) ? [] : [option];
      }
      return { ...d, [q.id]: { ...cur, picked } };
    });
  }

  function setText(q: PlannerQuestion, text: string) {
    setDraft((d) => ({ ...d, [q.id]: { ...(d[q.id] ?? { picked: [] }), text } }));
  }

  function submitAnswers() {
    const answers: Answer[] = [];
    for (const q of answerable) {
      const cur = draft[q.id];
      const parts = [...(cur?.picked ?? []), (cur?.text ?? "").trim()].filter(Boolean);
      answers.push({ questionId: q.id, ...(q.topic ? { topic: q.topic } : {}), question: q.question,
        answer: parts.join(", "), disposition: parts.length ? "answered" : "deferred" });
    }
    const readable =
      answers.map((a) => a.answer || "Skipped").join(" • ");
    setSession((s) => ({ ...s, turns: [...s.turns, { role: "user", text: readable }] }));
    setDraft({});
    send(goal.trim(), [...collected, ...answers]);
  }

  function reset() {
    clearSession();
    setSession({ goal: "", started: false, turns: [], collected: [] });
    setDraft({});
    setError(null);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{tn("labels.planWithAdBrain")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!started ? (
          <>
            <Textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="e.g. Get more leads near Mohali, around ₹300/day, push the free consultation."
            />
            <div>
              <Button onClick={start} disabled={!goal.trim()}>
                <Sparkles className="h-4 w-4" /> {tn("labels.start")}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <CampaignChatTurns turns={turns} done={done} draft={draft} busy={loading || Boolean(session.pending)} onPick={togglePick} onText={setText} />

            {loading && (
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
              </div>
            )}
            {error && <Alert variant="error">{error}</Alert>}
            {session.pending && !loading && !done && (
              <div>
                <Alert variant="warning">A draft may already have been saved. Check Saved drafts before retrying.</Alert>
                <Button variant="outline" className="mt-2" onClick={() => { if (session.pending) void send(session.pending.goal, session.pending.answers); }}>
                  <RotateCcw className="h-4 w-4" /> {tn("labels.retry")}
                </Button>
              </div>
            )}

            {session.handoff && <div className="space-y-3">
              <Alert>{session.handoff.message}</Alert>
              <div className="flex flex-wrap gap-2">
                {onEditManually && <Button onClick={() => onEditManually([goal, ...collected.filter(answer => answer.answer.trim())
                  .map(answer => `${answer.question}: ${answer.answer}`)].join("\n").slice(0, 2000))}>
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> {tn("labels.continueInEditor")}
                </Button>}
                <Button variant="outline" onClick={reset}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> {tn("labels.startOver")}
                </Button>
              </div>
            </div>}

            {activeQuestions && answerable.length > 0 && !loading && !session.pending && (
              <div className="flex items-center gap-2">
                <Button onClick={submitAnswers}>
                  <Send className="h-4 w-4" /> {tn("labels.sendAnswers")}
                </Button>
                <span className="text-xs text-slate-400">
                  {tn("labels.unansweredSkipped")}
                </span>
              </div>
            )}

            {done && (
              <div>
                <Button variant="outline" onClick={reset}>
                  <RotateCcw className="h-4 w-4" /> {tn("labels.planAnother")}
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
