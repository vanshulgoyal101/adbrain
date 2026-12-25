import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ASSISTANT_TURNS_BUDGET_MS, ASSISTANT_TURN_WAIT_MS, createFailureLines, parseCreateStream } from "../scripts/lib/smoke-create-failures.mjs";

describe("parseCreateStream (#2504)", () => {
  it("returns the final result and counts streamed ads, skipping cut-off lines", () => {
    const text = [
      JSON.stringify({ type: "progress", step: 1 }),
      JSON.stringify({ type: "creative", angleId: "a" }),
      "{\"type\":\"creat",
      JSON.stringify({ type: "creative", angleId: "b" }),
      JSON.stringify({ type: "result", status: 200, body: { creatives: [{}, {}], failures: [{ angle: "Price", error: "Too long" }] } }),
      "",
    ].join("\n");
    const { result, streamed } = parseCreateStream(text);
    expect(streamed).toBe(2);
    expect(result?.status).toBe(200);
    expect(result?.body.failures).toHaveLength(1);
  });

  it("keeps a 0-ad 502 result and reports no result for a cut stream", () => {
    const failed = parseCreateStream(JSON.stringify({ type: "result", status: 502, body: { error: "No ads", failures: [] } }));
    expect(failed.result?.status).toBe(502);
    expect(parseCreateStream(JSON.stringify({ type: "progress" })).result).toBeNull();
  });
});

describe("createFailureLines (#2504)", () => {
  it("is silent when every ad saved", () => {
    expect(createFailureLines({ expected: 3, saved: 3, failures: [], usage: [] })).toEqual([]);
  });

  it("names each missing ad and groups failed attempts by reason, provider and model", () => {
    const row = { usage_kind: "text", provider: "groq", model: "m1", status: "error", error_code: "CreativeValidationError",
      metadata: { validationRules: ["too-long"] } };
    const lines = createFailureLines({
      expected: 3,
      saved: 2,
      failures: [{ angle: "Price", error: "Could not write this ad.\nstack" }],
      usage: [row, row, { usage_kind: "text", provider: "gemini", model: "m2", status: "error", error_code: "LLM_RATE_LIMIT" },
        { usage_kind: "text", provider: "groq", model: "m1", status: "fallback", error_code: "X" }],
    });
    expect(lines).toEqual([
      "NOTE missing ad \"Price\": Could not write this ad.",
      "NOTE failed attempts: 2× CreativeValidationError[too-long] (groq/m1); 1× LLM_RATE_LIMIT (gemini/m2)",
    ]);
  });

  it("pairs each missing ad with only its own failed attempts", () => {
    const lines = createFailureLines({
      expected: 3,
      saved: 1,
      failures: [
        { angle: "Value", angleId: "value", error: "generic failure" },
        { angle: "Problem", angleId: "problem", error: "generic failure" },
      ],
      usage: [
        { usage_kind: "text", provider: "google", model: "gemini", status: "error", error_code: "LLM_HTTP_503", metadata: { angle: "value" } },
        { usage_kind: "text", provider: "groq", model: "qwen", status: "error", error_code: "LLM_HTTP_429", metadata: { angle: "problem" } },
      ],
    });

    expect(lines).toEqual([
      'NOTE missing ad "Value": 1× LLM_HTTP_503 (google/gemini)',
      'NOTE missing ad "Problem": 1× LLM_HTTP_429 (groq/qwen)',
      "NOTE failed attempts: 1× LLM_HTTP_503 (google/gemini); 1× LLM_HTTP_429 (groq/qwen)",
    ]);
  });

  it("uses a known failure code when no provider attempt rows exist", () => {
    expect(createFailureLines({
      expected: 2,
      saved: 0,
      failures: [
        { angle: "Value", angleId: "value", code: "NO_LLM_KEYS" },
        { angle: "Problem", angleId: "problem", code: "NO_LLM_KEYS" },
      ],
      usage: [],
    })).toEqual([
      'NOTE missing ad "Value": NO_LLM_KEYS',
      'NOTE missing ad "Problem": NO_LLM_KEYS',
      "NOTE failed attempts: none recorded for this run",
    ]);
  });

  it("uses a bounded per-ad error when no provider attempt rows or code exist", () => {
    const error = `${"provider failure ".repeat(12)}\nstack trace`;
    const expectedReason = `${"provider failure ".repeat(9)}provide`;
    expect(createFailureLines({
      expected: 1,
      saved: 0,
      failures: [{ angle: "Problem", angleId: "problem", error }],
      usage: [],
    })).toEqual([
      `NOTE missing ad "Problem": ${expectedReason}`,
      "NOTE failed attempts: none recorded for this run",
    ]);
  });

  it("says when the result or the attempts were not read", () => {
    expect(createFailureLines({ expected: 3, saved: 1, failures: null, usage: null })).toEqual([
      "NOTE 2 missing ads not named by Create (the run's result was not read)",
      "NOTE failed attempts: not read",
    ]);
    expect(createFailureLines({ expected: 3, saved: null, failures: null, usage: [] })).toEqual([
      "NOTE failed attempts: none recorded for this run",
    ]);
  });
});

describe("assistant turn wait (#3686)", () => {
  it("outlasts the page's request limit, so a slow turn ends in Try again, not a smoke failure", () => {
    const limit = Number(/AbortSignal\.timeout\((\d[\d_]*)\)/.exec(readFileSync("src/components/ad-assistant/requests.ts", "utf8"))![1].replaceAll("_", ""));
    expect(ASSISTANT_TURN_WAIT_MS).toBeGreaterThan(limit + 10_000);
    expect(ASSISTANT_TURNS_BUDGET_MS).toBeLessThanOrEqual(300_000);
    expect(readFileSync("scripts/smoke-core.mjs", "utf8")).not.toMatch(/generate\.or\(decision\)\.or\(retry\)\.first\(\)\.waitFor\(\{ state: "visible", timeout: 60_000/);
  });
});
