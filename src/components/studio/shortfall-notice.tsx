"use client";

import { Button } from "@/components/ui/button";

export interface Shortfall { brief: string; missing: number; expected: number; ended: boolean }

/** #1261: how many ads of the newest batch are still coming or could not be made, with a way to make them. */
export function ShortfallNotice({ shortfall, onMakeMore }: { shortfall: Shortfall; onMakeMore: (more: { brief: string; count: number }) => void }) {
  return (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          {shortfall.ended ? (
            <>
              <span>{shortfall.missing} of {shortfall.expected} ads couldn&apos;t be made this time.</span>
              {shortfall.brief.trim() && (
                <Button size="sm" variant="outline" onClick={() => onMakeMore({ brief: shortfall.brief, count: shortfall.missing })}>
                  Make {shortfall.missing} more
                </Button>
              )}
            </>
          ) : (
            <span>
              {shortfall.missing === 1 ? "1 more ad is still being made. It appears here when it's ready." : `${shortfall.missing} more ads are still being made. They appear here when they're ready.`}
            </span>
          )}
        </div>
  );
}
