import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceLoading } from "@/components/ui/workspace-loading";

/** Studio: the title, then ad pictures two across on a phone. */
export default function Loading() {
  return (
    <WorkspaceLoading>
      <Skeleton className="h-8 w-40 max-w-full bg-slate-200" />
      <Skeleton className="mt-3 h-4 w-72 max-w-full" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[0, 1, 2, 3].map((tile) => <Skeleton key={tile} className="aspect-square w-full" />)}
      </div>
    </WorkspaceLoading>
  );
}
