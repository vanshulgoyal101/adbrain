import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceLoading } from "@/components/ui/workspace-loading";

/** Create ads: the title, the goal box, a row of choices, then the main button. */
export default function Loading() {
  return (
    <WorkspaceLoading>
      <Skeleton className="h-8 w-44 max-w-full bg-slate-200" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      <Skeleton className="mt-6 h-28 w-full" />
      <div className="mt-4 flex flex-wrap gap-2">
        {[0, 1, 2].map((chip) => <Skeleton key={chip} className="h-11 w-28 rounded-full" />)}
      </div>
      <Skeleton className="mt-6 h-11 w-full bg-slate-200 sm:w-48" />
    </WorkspaceLoading>
  );
}
