"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import { LOCALE_COOKIE, toLocale } from "@/i18n/locale";

const WORDS = { en: en.pageStates, hi: hi.pageStates };

/** The app language for a client error boundary, which gets no props from the server: English first, the owner's cookie after mount. */
export function useCookieWords(): (typeof en)["pageStates"] {
  const [locale, setLocale] = useState<"en" | "hi">("en");
  useEffect(() => {
    const match = document.cookie.split("; ").find((part) => part.startsWith(`${LOCALE_COOKIE}=`));
    setLocale(toLocale(match?.slice(LOCALE_COOKIE.length + 1)));
  }, []);
  return WORDS[locale];
}

/** #3181: one calm sentence for an error or a missing page, with a way forward; no sign-in link inside the app. */
export function PageState({ title, body, mark, retry, retryLabel, homeLabel, extra, fullScreen }: {
  title: string;
  body: string;
  mark?: ReactNode;
  retry?: () => void;
  retryLabel?: string;
  homeLabel?: string;
  extra?: ReactNode;
  fullScreen?: boolean;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (retry) headingRef.current?.focus(); }, [retry]);
  return (
    <div className={`flex ${fullScreen ? "min-h-screen" : "min-h-[50vh]"} flex-col items-center justify-center gap-4 p-6 text-center`}>
      {mark}
      <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold text-slate-900">{title}</h1>
      <p className="max-w-md text-sm text-slate-600">{body}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        {retry ? <Button onClick={retry}>{retryLabel}</Button> : null}
        {homeLabel ? <Link href="/"><Button variant="outline">{homeLabel}</Button></Link> : null}
      </div>
      {extra}
    </div>
  );
}
