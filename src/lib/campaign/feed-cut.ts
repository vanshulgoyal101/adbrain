import { clipGraphemes, graphemeCount } from "@/lib/text/graphemes";

/** #3309: where Meta usually cuts an ad in the feed: the text before "See more", and the headline. */
export const PRIMARY_TEXT_CUT = 125;
export const HEADLINE_CUT = 40;

export type FeedCut = { primary: string | null; headline: string | null };

/** What shows before the cut, for each part that runs past it (null when it fits). Warning only; the text is never changed. */
export function feedCut(creative: { headline?: string | null; primary_text?: string | null }): FeedCut {
  const primary = (creative.primary_text ?? "").trim();
  const headline = (creative.headline ?? "").trim();
  return {
    primary: graphemeCount(primary) > PRIMARY_TEXT_CUT ? clipGraphemes(primary, PRIMARY_TEXT_CUT).trimEnd() : null,
    headline: graphemeCount(headline) > HEADLINE_CUT ? clipGraphemes(headline, HEADLINE_CUT).trimEnd() : null,
  };
}
