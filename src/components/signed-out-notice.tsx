"use client";

import { useEffect, useState } from "react";
import { useNotices } from "@/i18n/notices";
import { SIGNED_OUT_EVENT } from "@/lib/signed-out";

/** Shows after any step is answered signed out; Sign in returns to this same page and step. */
export function SignedOutNotice() {
  const tn = useNotices();
  const [signedOut, setSignedOut] = useState(false);
  useEffect(() => {
    const show = () => setSignedOut(true);
    window.addEventListener(SIGNED_OUT_EVENT, show);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, show);
  }, []);
  if (!signedOut) return null;
  const back = `${window.location.pathname}${window.location.search}`;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
      <p>{tn("signedOut.body")}</p>
      <a className="min-h-11 inline-flex items-center rounded-md bg-primary px-4 font-medium text-primary-foreground" href={`/login?redirect=${encodeURIComponent(back)}`}>{tn("signedOut.action")}</a>
    </div>
  );
}
