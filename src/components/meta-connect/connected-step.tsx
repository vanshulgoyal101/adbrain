import { CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ConnectionDTO } from "@/lib/meta/connect-contracts";
import { formatAccount } from "@/components/meta-connect/account-format";

export function ConnectedStep({ connection, selected, reviewActivation, onContinue, onChange }: {
  connection: ConnectionDTO;
  selected: NonNullable<ConnectionDTO["selected"]>;
  reviewActivation: boolean;
  onContinue: () => void;
  onChange: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex gap-3 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">{selected.pageName}</p>
          <p>{selected.accountName} · {formatAccount(selected.adAccountId)} · {selected.currency}</p>
          <p>{selected.timezoneName}</p>
        </div>
      </div>
      {connection.capabilities.canActivate.state === "blocked" && (
        <p className="text-sm text-amber-800">{connection.capabilities.canActivate.blockers[0]?.message}</p>
      )}
      {connection.capabilities.canActivate.state === "unknown" && (
        <p className="text-sm text-slate-600">Meta readiness still needs a fresh check before anything can run.</p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={onContinue}
        >
          {reviewActivation ? "Review activation" : "Continue to review"}
        </Button>
        <Button variant="ghost" onClick={onChange}><RefreshCw className="h-4 w-4" aria-hidden="true" />Change</Button>
      </div>
    </div>
  );
}
