"use client";

import { useEffect } from "react";
import { Brain } from "lucide-react";
import { PageState, useCookieWords } from "@/components/page-state";
import { SIGN_IN_HREF } from "@/lib/site";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const words = useCookieWords();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <PageState fullScreen title={words.errorTitle} body={words.errorBody} retry={retry} retryLabel={words.retry}
      mark={<p className="flex items-center gap-2 text-sm font-medium text-blue-600"><Brain size={24} aria-hidden="true" />AdBrain</p>}
      extra={<a href={SIGN_IN_HREF} className="text-sm font-medium text-blue-700 underline">{words.signIn}</a>} />
  );
}
