// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MetaConnectDialog } from "@/components/meta-connect/meta-connect-dialog";
import { RecoveryStep } from "@/components/meta-connect/recovery-step";
import { NoticesProvider } from "@/i18n/notices";
import { buildAttemptBlockers } from "@/lib/meta/attempt-recovery";
import { MetaConnectClientError } from "@/lib/meta-connect-ui/client";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { businessId, connectedAttemptForActivation } from "./fixtures/meta-connect-w3";

const base = { snapshot: null, candidates: [], discoveryComplete: true };
const page = { tasks: ["MANAGE"] };
const cases = [
  ["permission declined", { state: "action_required", errorCode: "MISSING_PERMISSION" }, "blockerPermission", "reconnect"],
  ["expired token", { state: "expired", errorCode: "REAUTH_REQUIRED" }, "blockerReauth", "reconnect"],
  ["no ad account", { state: "action_required", errorCode: "SETUP_REQUIRED", snapshot: { adAccounts: [], pages: [page] } }, "blockerNoAdAccount", "reconnect"],
  ["no Page", { state: "action_required", errorCode: "SETUP_REQUIRED", snapshot: { adAccounts: [{ id: "a" }], pages: [] } }, "blockerNoPage", "reconnect"],
  ["Meta list incomplete", { state: "action_required", errorCode: "DISCOVERY_INCOMPLETE", discoveryComplete: false }, "blockerIncomplete", "checkAgain"],
] as const;

describe("Connect Meta failures in the owner's language (#3244)", () => {
  for (const [lang, messages] of [["en", en], ["hi", hi]] as const) {
    const m = messages.notices.metaConnectSteps as Record<string, string>;
    const words = { locale: lang, messages: messages.notices } as never;
    describe(lang, () => {
      for (const [name, input, key, action] of cases) {
        it(`${name}: one owner sentence and the next action`, () => {
          const blockers = buildAttemptBlockers({ ...base, ...input } as never);
          render(<NoticesProvider words={words}><RecoveryStep attempt={{ blockers } as never} needsReconnect={action === "reconnect"} onRetry={vi.fn()} onReconnect={vi.fn()} /></NoticesProvider>);
          expect(screen.getByText(m[key])).toBeTruthy();
          for (const blocker of blockers) if (blocker.message !== m[key]) expect(screen.queryByText(blocker.message)).toBeNull();
          expect(screen.getByRole("button", { name: m[action] })).toBeTruthy();
        });
      }

      it("rate limited: a wait sentence, never the server's text", async () => {
        const pending = { ...connectedAttemptForActivation, state: "action_required" as const, connection: null, blockers: [] };
        const client = { attempt: vi.fn().mockRejectedValue(new MetaConnectClientError("(#4) Application request limit reached", { code: "RATE_LIMITED", retryable: true })) } as never;
        render(<NoticesProvider words={words}><MetaConnectDialog businessId={businessId} intent={pending.intent} initialAttempt={pending}
          open onClose={vi.fn()} onConnected={vi.fn()} client={client} /></NoticesProvider>);
        await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
        expect(screen.getByRole("alert").textContent).toContain(m.blockerBusy);
        expect(document.body.textContent).not.toContain("Application request limit");
      });
    });
  }
});
