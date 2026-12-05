import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceLoading } from "@/components/ui/workspace-loading";

/** Settings: the title, then stacked setting cards. */
export default function Loading() {
  return (
    <WorkspaceLoading>
      <Skeleton className="h-8 w-36 max-w-full bg-slate-200" />
      <div className="mt-6 space-y-4">
        {[0, 1, 2].map((card) => (
          <div key={card} className="space-y-3 rounded-lg border border-slate-200 p-4">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-11 w-full sm:w-40" />
          </div>
        ))}
      </div>
    </WorkspaceLoading>
  );
}
