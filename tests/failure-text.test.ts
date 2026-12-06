import { describe, expect, it } from "vitest";
import { failureText } from "@/lib/failure-text";
import { MetaConnectClientError } from "@/lib/meta-connect-ui/client";

describe("failureText", () => {
  it("keeps the words the server sent", () => {
    expect(failureText(new Error("Your session ended. Sign in again."), "Try again")).toBe("Your session ended. Sign in again.");
  });

  it("replaces the browser's own English for a lost connection, a timeout or a non-JSON reply", () => {
    for (const reason of [
      new TypeError("Load failed"),
      new TypeError("Failed to fetch"),
      new SyntaxError("Unexpected token '<', \"<!DOCTYPE \"... is not valid JSON"),
      new DOMException("The operation was aborted.", "AbortError"),
      new DOMException("signal timed out", "TimeoutError"),
    ]) expect(failureText(reason, "Try again")).toBe("Try again");
  });

  it("falls back for anything that isn't an error with a message", () => {
    expect(failureText("offline", "Try again")).toBe("Try again");
    expect(failureText(new Error(" "), "Try again")).toBe("Try again");
  });

  it("#3462: the connection client's own developer sentences fall back; the server's owner words stay", () => {
    expect(failureText(new MetaConnectClientError("AdBrain returned an invalid connection response.", { retryable: true }), "Couldn't check Meta")).toBe("Couldn't check Meta");
    expect(failureText(new MetaConnectClientError("आपका सेशन खत्म हुआ।", { code: "SIGNED_OUT", ownerWords: true }), "x")).toBe("आपका सेशन खत्म हुआ।");
  });
});
