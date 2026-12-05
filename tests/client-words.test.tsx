// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { CLIENT_WORD_NAMESPACES } from "@/i18n/client-word-namespaces";
import { ClientWordsProvider, type ClientWords } from "@/i18n/client-words";
import { namespaceMessages } from "@/i18n/locale";

// The setup file swaps `useWords` for a two-language reader; these tests use the real one the layout feeds.
async function real() {
  return (await vi.importActual<typeof import("@/i18n/client-words")>("@/i18n/client-words")).useWords;
}

const hiWords = { locale: "hi", messages: Object.fromEntries(CLIENT_WORD_NAMESPACES.map(name => [name, namespaceMessages("hi", name)])) } as ClientWords;

describe("client words", () => {
  it("reads the owner's language from the provider", async () => {
    const useWords = await real();
    const wrapper = ({ children }: { children: ReactNode }) => <ClientWordsProvider words={hiWords}>{children}</ClientWordsProvider>;
    const { result } = renderHook(() => useWords("hi", "pauseAll"), { wrapper });
    expect(result.current("title")).toBe(namespaceMessages("hi", "pauseAll").title);
  });

  it("falls back to English outside a provider or for another language", async () => {
    const useWords = await real();
    const { result } = renderHook(() => useWords("hi", "pauseAll"));
    expect(result.current("title")).toBe(namespaceMessages("en", "pauseAll").title);
  });
});

describe("the layout's namespace list (#3291)", () => {
  it("lives in a module without \"use client\": a server file importing a value from a client module gets a reference, not the array", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("src/i18n/client-word-namespaces.ts", "utf8")).not.toMatch(/^["']use client["']/m);
    expect(readFileSync("src/i18n/client-words.tsx", "utf8")).not.toMatch(/export const CLIENT_WORD_NAMESPACES/);
    expect(readFileSync("src/app/(app)/layout.tsx", "utf8")).toMatch(/CLIENT_WORD_NAMESPACES } from "@\/i18n\/client-word-namespaces"/);
  });
});
