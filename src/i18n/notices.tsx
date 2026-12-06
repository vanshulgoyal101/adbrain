"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { noticesTranslator, type Words } from "@/i18n/words";

const NoticesContext = createContext<Words<"notices"> | undefined>(undefined);

/** #2345: the (app) layout passes the owner's `notices` words once, so client fallbacks needn't be threaded as props. */
export function NoticesProvider({ words, children }: { words: Words<"notices">; children: ReactNode }) {
  return <NoticesContext.Provider value={words}>{children}</NoticesContext.Provider>;
}

/** The fallback words for a client component; English outside the provider (tests, pages outside the app shell). */
export function useNotices() {
  const words = useContext(NoticesContext);
  return useMemo(() => noticesTranslator(words), [words]);
}

/** A translator for one `notices` group: `const t = useNoticeGroup("studioTexts"); t("save")`. */
export function useNoticeGroup(group: string) {
  const tn = useNotices();
  return (key: string): string => tn(`${group}.${key}` as never);
}

/** The owner's language for client code that formats names itself (Intl); English outside the provider. */
export function useNoticesLocale() {
  return useContext(NoticesContext)?.locale ?? "en";
}
