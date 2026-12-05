"use client";

import { useEffect } from "react";
import { PageState, useCookieWords } from "@/components/page-state";

/** An error inside the app keeps the nav; the owner gets one sentence and a retry. */
export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const words = useCookieWords();
  useEffect(() => { console.error(error); }, [error]);
  return <PageState title={words.errorTitle} body={words.errorBody} retry={retry} retryLabel={words.retry} homeLabel={words.backHome} />;
}
