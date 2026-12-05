import { Skeleton, SkeletonPage } from "@/components/ui/skeleton";

/** The campaign cards' shape: a title row, then one card per campaign with a headline, a line and a figures strip. */
export default function Loading() {
  return (
    <SkeletonPage>
      <Skeleton className="h-8 w-48 max-w-full bg-slate-200" />
      <div className="mt-6 space-y-4">
        {[0, 1, 2].map((card) => (
          <div key={card} className="rounded-lg border border-slate-200 p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="mt-3 h-3 w-1/3" />
            <div className="mt-4 grid grid-cols-3 gap-3">
              <Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonPage>
  );
}
