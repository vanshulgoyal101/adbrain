import type { campaignsTranslator } from "@/i18n/words";
import { feedCut } from "@/lib/campaign/feed-cut";
import type { Creative } from "@/lib/types";

/** #3309: a quiet note on Review where Meta will cut an ad's text in the feed. Never blocks the send or edits the text. */
export function FeedCutNote({ ads, tc }: { ads: Pick<Creative, "id" | "headline" | "primary_text">[]; tc: ReturnType<typeof campaignsTranslator> }) {
  const notes = ads.flatMap((ad) => {
    const cut = feedCut(ad);
    return [
      cut.primary ? { key: `${ad.id}:primary`, text: tc("review.feedCut.primary", { shown: cut.primary }) } : null,
      cut.headline ? { key: `${ad.id}:headline`, text: tc("review.feedCut.headline", { shown: cut.headline }) } : null,
    ].filter((note) => note !== null);
  });
  if (!notes.length) return null;
  return (
    <ul className="mt-3 space-y-1 text-xs text-slate-600" aria-label={tc("review.feedCut.label")}>
      {notes.map((note) => <li key={note.key}>{note.text}</li>)}
    </ul>
  );
}
