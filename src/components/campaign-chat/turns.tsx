import { Alert } from "@/components/ui/alert";
import { useNotices } from "@/i18n/notices";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PlannerQuestion } from "@/lib/campaign/planner";
import type { Turn } from "./session";

export type ChatDraft = Record<string, { picked: string[]; text: string }>;

/** The interview so far: the owner's answers, the planner's questions, and the pickable options of the open question. */
export function CampaignChatTurns({ turns, done, draft, busy, onPick, onText }: {
  turns: Turn[];
  done: boolean;
  draft: ChatDraft;
  busy: boolean;
  onPick: (question: PlannerQuestion, option: string) => void;
  onText: (question: PlannerQuestion, text: string) => void;
}) {
  const tn = useNotices();
  return (
    <>
    {turns.map((turn, i) => {
      if (turn.role === "user") {
        return (
          <div key={i} className="flex justify-end">
            <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-blue-600 px-3.5 py-2 text-sm text-white">
              {turn.text}
            </div>
          </div>
        );
      }
      if (turn.role === "summary") {
        return (
          <Alert key={i} variant="success">
            {turn.text}
          </Alert>
        );
      }
      const isActive = i === turns.length - 1 && !done;
      return (
        <div key={i} className="flex flex-col gap-3">
          {turn.questions.map((q) => (
            <div
              key={q.id + q.question}
              className="max-w-[92%] rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 p-3.5"
            >
              <p className="text-sm font-medium text-slate-800">
                {q.question}
              </p>
              {q.help && (
                <p className="mt-1 text-xs text-slate-500">{q.help}</p>
              )}
              {isActive && q.id !== "note" && (
                <>
                  {!!q.options?.length && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {q.options.map((opt) => {
                        const picked = draft[q.id]?.picked.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={busy}
                            onClick={() => onPick(q, opt)}
                            className={cn(
                              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                              picked
                                ? "border-blue-500 bg-blue-50 text-blue-700"
                                : "border-slate-300 text-slate-600 hover:border-slate-400",
                            )}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {(q.allowText || q.type === "text") && (
                    <Input
                      aria-label={q.question}
                      value={draft[q.id]?.text ?? ""}
                      disabled={busy}
                      onChange={(e) => onText(q, e.target.value)}
                      placeholder={tn("labels.typeYourOwn")}
                      className="mt-2"
                    />
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      );
    })}
    </>
  );
}
