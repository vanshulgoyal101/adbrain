// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const locale = vi.hoisted(() => ({ current: "en" }));
vi.mock("@/i18n/request-locale", () => ({ requestLocale: async () => locale.current }));

import AppLoading from "@/app/(app)/loading";
import BrandLoading from "@/app/(app)/brand/loading";
import CreateLoading from "@/app/(app)/create/loading";
import StudioLoading from "@/app/(app)/studio/loading";
import SettingsLoading from "@/app/(app)/settings/loading";

afterEach(cleanup);

const screens = { app: AppLoading, brand: BrandLoading, create: CreateLoading, studio: StudioLoading, settings: SettingsLoading };

describe("loading screens (#1226)", () => {
  for (const [lang, name] of [["en", en.shell.loadingWorkspace], ["hi", hi.shell.loadingWorkspace]] as const) {
    for (const [route, Screen] of Object.entries(screens)) {
      it(`${route} announces "${name}" in ${lang}`, async () => {
        locale.current = lang;
        // The screen returns the async server component; resolve it as Next does.
        const shell = Screen() as unknown as { type: (props: unknown) => Promise<React.ReactElement>; props: unknown };
        render(await shell.type(shell.props));
        expect(screen.getByRole("status", { name })).toBeTruthy();
      });
    }
  }
});
