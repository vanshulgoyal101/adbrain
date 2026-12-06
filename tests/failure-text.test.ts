import { describe, expect, it } from "vitest";
import { failureText } from "@/lib/failure-text";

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
});
