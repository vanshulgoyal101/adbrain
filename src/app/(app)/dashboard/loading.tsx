import { Skeleton, SkeletonPage } from "@/components/ui/skeleton";

/** Home's shape: a heading, one primary block, then the figures and recent items. */
export default function Loading() {
  return (
    <SkeletonPage>
      <Skeleton className="h-8 w-56 max-w-full bg-slate-200" />
      <Skeleton className="mt-6 h-28 w-full" />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Skeleton className="h-20" /><Skeleton className="h-20" />
      </div>
      <div className="mt-6 space-y-3">
        {[0, 1, 2].map((row) => <Skeleton key={row} className="h-12 w-full" />)}
      </div>
    </SkeletonPage>
  );
}
