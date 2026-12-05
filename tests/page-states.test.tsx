// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PAGE_STATE_WORDS } from "@/i18n/page-state-words";

const locale = vi.hoisted(() => ({ current: "en" as "en" | "hi" }));
vi.mock("@/i18n/request-locale", () => ({ requestLocale: async () => locale.current }));

import AppError from "@/app/(app)/error";
import AppNotFound from "@/app/(app)/not-found";

afterEach(() => { cleanup(); document.cookie = "adbrain_lang=; max-age=0"; });

describe("in-app error and missing page (#3181)", () => {
  for (const [lang, words] of [["en", PAGE_STATE_WORDS.en], ["hi", PAGE_STATE_WORDS.hi]] as const) {
    it(`error page in ${lang} retries and never offers sign in`, async () => {
      document.cookie = `adbrain_lang=${lang}`;
      vi.spyOn(console, "error").mockImplementation(() => {});
      const retry = vi.fn();
      render(<AppError error={new Error("x")} retry={retry} />);
      expect(await screen.findByText(words.errorTitle)).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: words.retry }));
      expect(retry).toHaveBeenCalledOnce();
      expect(screen.getByRole("link", { name: words.backHome }).getAttribute("href")).toBe("/");
      expect(screen.queryByText(words.signIn)).toBeNull();
    });

    it(`missing page in ${lang} offers Back to Home`, async () => {
      locale.current = lang;
      const shell = (await AppNotFound()) as React.ReactElement;
      render(shell);
      expect(screen.getByText(words.notFoundTitle)).toBeTruthy();
      expect(screen.getByRole("link", { name: words.backHome })).toBeTruthy();
    });
  }
});
