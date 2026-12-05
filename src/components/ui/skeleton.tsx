import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A grey block that holds a content's place; the pulse stops under reduced motion. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded bg-slate-100", className)} />;
}

/** Wraps a page-shaped skeleton: hidden from screen readers, busy for assistive tech, pulsing only when motion is allowed. */
export function SkeletonPage({ children }: { children: ReactNode }) {
  return (
    <div aria-busy="true" className="min-h-[60vh] w-full">
      <div aria-hidden="true" className="motion-safe:animate-pulse">{children}</div>
    </div>
  );
}
