import { Button } from "@/components/ui/button";
import { useNotices } from "@/i18n/notices";

/** First step: what will happen and what we never do, in one sentence, above the one primary action (#1226). */
export function DisconnectedStep({ onConnect }: { onConnect: () => void }) {
  const tn = useNotices();
  const t = (key: string) => tn(`metaConnectSteps.${key}` as never);
  return (
    <>
      <p className="text-sm text-slate-700">{t("intro")}</p>
      <Button className="min-h-11 w-full sm:w-auto" onClick={onConnect}>{t("connectBusiness")}</Button>
    </>
  );
}
