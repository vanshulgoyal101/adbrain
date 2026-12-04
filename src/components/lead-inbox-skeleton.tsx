/** #2985: while the first page of enquiries loads, show the shape of the rows instead of a lone spinner. */
export function LeadInboxSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="border-y border-slate-200">
      <div aria-hidden="true" className="divide-y divide-slate-100 motion-safe:animate-pulse">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-3 py-3">
            <span className="size-10 shrink-0 rounded-full bg-slate-100" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="h-4 w-2/5 rounded bg-slate-100" />
              <span className="h-3 w-3/5 rounded bg-slate-100" />
            </span>
            <span className="h-11 w-24 shrink-0 rounded-md bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
