import { Button } from "@/components/ui/button";

/** First step: what will happen and what we never do, in one sentence, above the one primary action (#1226). */
export function DisconnectedStep({ onConnect }: { onConnect: () => void }) {
  return (
    <>
      <p className="text-sm text-slate-700">You sign in to Facebook, then pick the business and Page your ads will run from. We never post or spend without your OK.</p>
      <Button className="min-h-11 w-full sm:w-auto" onClick={onConnect}>Connect Business</Button>
    </>
  );
}
