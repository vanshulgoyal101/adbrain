import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceLoading } from "@/components/ui/workspace-loading";

/** The fallback for a page without its own shape: a title, a search row, then list rows. */
export default function Loading() {
  return (
    <WorkspaceLoading>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-8 w-48 max-w-full bg-slate-200" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-7 flex gap-3 border-y border-slate-200 py-4">
        <Skeleton className="h-10 min-w-0 flex-1" />
        <Skeleton className="h-10 w-24 shrink-0 bg-slate-200" />
      </div>
      <div className="divide-y divide-slate-100">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-4 py-5">
            <Skeleton className="h-12 w-12 shrink-0" />
            <div className="min-w-0 flex-1 space-y-3">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </WorkspaceLoading>
  );
}
