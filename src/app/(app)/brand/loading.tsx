import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceLoading } from "@/components/ui/workspace-loading";

/** Brand: the title, then the business fields one under another on a phone. */
export default function Loading() {
  return (
    <WorkspaceLoading>
      <Skeleton className="h-8 w-40 max-w-full bg-slate-200" />
      <Skeleton className="mt-3 h-4 w-72 max-w-full" />
      <div className="mt-6 space-y-5">
        {[0, 1, 2, 3].map((field) => (
          <div key={field}>
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-2 h-11 w-full" />
          </div>
        ))}
        <Skeleton className="h-11 w-full bg-slate-200 sm:w-40" />
      </div>
    </WorkspaceLoading>
  );
}
