import { Skeleton, SkeletonPage } from "@/components/ui/skeleton";

/** The enquiry rows' shape: an avatar, a name and time line, and the reply buttons. */
export default function Loading() {
  return (
    <SkeletonPage>
      <Skeleton className="h-8 w-40 max-w-full bg-slate-200" />
      <Skeleton className="mt-6 h-11 w-full" />
      <div className="mt-4 divide-y divide-slate-100">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="flex items-center gap-3 py-4">
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
            </div>
            <Skeleton className="h-11 w-11 shrink-0" />
          </div>
        ))}
      </div>
    </SkeletonPage>
  );
}
