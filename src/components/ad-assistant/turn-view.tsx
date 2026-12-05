"use client";

import { useNotices, useNoticeGroup } from "@/i18n/notices";import { useRef } from "react";
import { Bot, RotateCcw, Send, Shuffle, Wand2 } from "lucide-react";
import { ResultCard } from "@/components/ad-assistant/result-card";
import { AI_ANSWER, RANDOM_ANSWER, type Question } from "@/components/ad-assistant/turn";
import type { Turn } from "@/lib/creative/assistant-draft";
import { Button } from "@/components/ui/button";
import { isWriteYourOwnOption } from "@/lib/creative/interview-options";
import type { Business, Creative } from "@/lib/types";

export function TurnView({
  turn,
  active,
  disabled,
  custom,
  setCustom,
  onAnswer,
  onStatus,
  onEdited,
  onMakeMissing,
  brand,
}: {
  turn: Turn;
  active: boolean;
  disabled: boolean;
  custom: string;
  setCustom: (v: string) => void;
  onAnswer: (q: Question, text: string, displayText?: string) => void;
  onStatus: (id: string, status: "draft" | "approved") => void;
  onEdited: (creative: Creative) => void;
  onMakeMissing?: () => void;
  brand: Business;
}) {
  const tx = useNoticeGroup("studioTexts");
  const tn = useNotices();
  const inputRef = useRef<HTMLInputElement>(null);
  if (turn.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-slate-100 px-3.5 py-2 text-sm text-slate-900">
          {turn.text}
        </div>
      </div>
    );
  }

  if (turn.role === "assistant") {
    return (
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-blue-100 text-blue-700">
          <Bot className="h-3.5 w-3.5" />
        </span>
        <p className="text-sm text-slate-600">{turn.text}</p>
      </div>
    );
  }

  if (turn.role === "result") {
    return (
      <div className="flex flex-col gap-2">
        <h2 data-result-heading className="scroll-mt-20 text-lg font-semibold text-slate-900 lg:scroll-mt-4">
          {turn.creatives.length > 1 ? "Your ads are ready. Pick the ones you like." : "Your ad is ready. Use it if you like it."}
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {turn.creatives.map((c) => (
            <ResultCard key={c.id} creative={c} brand={brand} onStatus={(status) => onStatus(c.id, status)} onEdited={onEdited} />
          ))}
        </div>
        {!!turn.missing && (
          <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-600">
            <span className="min-w-0 flex-1">
              {turn.missing} of {turn.creatives.length + turn.missing} ads couldn&apos;t be made this time.
            </span>
            {onMakeMissing && (
              <Button size="sm" variant="outline" onClick={onMakeMissing}>
                <RotateCcw className="h-4 w-4" /> Make {turn.missing === 1 ? "1 more ad" : `${turn.missing} more ads`}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  // question
  const q = turn.question;
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-blue-100 text-blue-700">
        <Bot className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 max-w-[92%] break-words rounded-lg border border-slate-200 bg-slate-50 p-3.5">
        <p className="text-sm font-medium text-slate-800">{q.question}</p>
        {q.help && <p className="mt-1 text-xs text-slate-500">{q.help}</p>}
        {active && (
          <div className="mt-3 flex flex-col gap-2">
            {!!q.options?.length && (
              <div className="flex flex-wrap gap-1.5">
                {q.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={disabled}
                    onClick={() => (isWriteYourOwnOption(opt) ? inputRef.current?.focus() : onAnswer(q, opt))}
                    className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              {q.aiCanDecide && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onAnswer(q, AI_ANSWER, "Let AI decide")}
                  className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                >
                  <Wand2 className="h-3.5 w-3.5" /> {tx("letAiDecide")}
                </button>
              )}
              {q.allowRandom && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onAnswer(q, RANDOM_ANSWER, "Surprise me")}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-600 hover:border-blue-400 hover:text-blue-700 disabled:opacity-50"
                >
                  <Shuffle className="h-3.5 w-3.5" /> {tx("surpriseMe")}
                </button>
              )}
            </div>
            {(q.allowText !== false || q.options?.some(isWriteYourOwnOption)) && (
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  value={custom}
                  aria-label={tn("labels.yourAnswer")}
                  maxLength={1000}
                  disabled={disabled}
                  onChange={(e) => setCustom(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && custom.trim()) {
                      e.preventDefault();
                      onAnswer(q, custom.trim());
                    }
                  }}
                  placeholder="…or type your own answer"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none"
                />
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={tn("labels.sendAnswer")}
                  disabled={disabled || !custom.trim()}
                  onClick={() => custom.trim() && onAnswer(q, custom.trim())}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
