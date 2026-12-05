"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createTranslator } from "use-intl/core";
import en from "../../messages/en.json";
import type { AppLocale } from "@/i18n/locale";

/** #3263: the namespaces browser components read; the (app) layout sends only these, in the owner's language. */
export const CLIENT_WORD_NAMESPACES = ["creative", "workQueue", "setup", "pauseAll", "home", "pilotDay7", "settings", "errors"] as const;
export type ClientWordNamespace = (typeof CLIENT_WORD_NAMESPACES)[number];
export type ClientWords = { locale: AppLocale; messages: { [N in ClientWordNamespace]: (typeof en)[N] } };

/** Loosely typed keys: the namespace is chosen by the caller, the JSON shape is checked on the server side. */
export type WordsTranslator = ((key: string, values?: Record<string, string | number>) => string) & { rich: (key: string, values?: Record<string, unknown>) => ReactNode };

const ClientWordsContext = createContext<ClientWords | undefined>(undefined);

export function ClientWordsProvider({ words, children }: { words: ClientWords; children: ReactNode }) {
  return <ClientWordsContext.Provider value={words}>{children}</ClientWordsContext.Provider>;
}

/** One namespace's translator for `locale`; English when no provider matches (tests, pages outside the app shell). */
export function useWords<N extends ClientWordNamespace>(locale: AppLocale, namespace: N) {
  const words = useContext(ClientWordsContext);
  const match = words && words.locale === locale ? words : undefined;
  return useMemo(
    () => createTranslator({ locale: match?.locale ?? "en", messages: { [namespace]: match?.messages[namespace] ?? en[namespace] }, namespace } as never) as unknown as WordsTranslator,
    [match, namespace],
  );
}
