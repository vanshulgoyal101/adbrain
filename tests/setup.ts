// Registers jest-dom matchers (toBeInTheDocument, etc.) for all tests.
import { vi } from "vitest";
import "@testing-library/jest-dom/vitest";

// #3263: in the app the layout sends one language's words; tests render any language directly, so read both here.
vi.mock("@/i18n/client-words", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/i18n/client-words")>();
  const { translator } = await import("@/i18n/locale");
  return { ...original, useWords: (locale: Parameters<typeof translator>[0], namespace: Parameters<typeof translator>[1]) => translator(locale, namespace) };
});
