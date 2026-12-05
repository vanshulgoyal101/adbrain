import { describe, expect, it } from "vitest";
import accountFunding from "./core/fixtures/meta/account-funding.json";
import { metaProblems } from "@/lib/meta/account-problem";

// #3318 (#1226): each Meta problem is one owner sentence plus one next action, in English and Hindi, from stored shapes only.
const funding = accountFunding[0].body;
const paise = (value: string) => Math.round(Number(value) * 100);
const DEVANAGARI = /[\u0900-\u097F]/;

describe("Meta problems in plain words (#3318)", () => {
  it.each([
    ["account disabled", { accountStatus: 2 }, "account_disabled", /disabled this ad account/, "Ask Meta to review", "Meta से जाँच करवाएँ"],
    ["failed payment", { accountStatus: 3, adAccountId: "act_9000000000000001" }, "payment_failed", /couldn't charge your card or UPI/, "Pay in Meta", "Meta में भुगतान करें"],
    ["unsettled balance", { accountStatus: 9 }, "payment_failed", /Pay the balance in Meta/, "Pay in Meta", "Meta में भुगतान करें"],
    ["closed account", { accountStatus: 101 }, "account_closed", /closed in Meta/, "Connect another account", "दूसरा खाता जोड़ें"],
    ["spend limit reached", { spendCapPaise: paise(funding.spend_cap), amountSpentPaise: paise(funding.spend_cap) + 1 }, "spend_limit", /reached its spending limit/, "Change the limit in Meta", "Meta में सीमा बदलें"],
    ["ad rejected", { adStates: ["approved", "rejected"] }, "ad_rejected", /didn't approve 1 of your ads/, "Fix the ad", "विज्ञापन ठीक करें"],
    ["ads rejected", { adStates: ["rejected", "rejected", "issues"] }, "ad_rejected", /didn't approve 2 of your ads/, "Fix the ad", "विज्ञापन ठीक करें"],
  ] as const)("%s", (_name, input, kind, sentence, label, labelHi) => {
    const [problem] = metaProblems(input);
    expect(problem.kind).toBe(kind);
    expect(problem.en).toMatch(sentence);
    expect(problem.hi).toMatch(DEVANAGARI);
    expect(problem.action?.label).toBe(label);
    expect(problem.action?.labelHi).toBe(labelHi);
    expect(`${problem.en} ${problem.hi}`).not.toMatch(/risk|policy violation|flagged|HTTP|error/i);
  });

  it("says the same in Hindi for the rejected count", () => {
    expect(metaProblems({ adStates: ["rejected"] })[0].hi).toBe("Meta ने आपका 1 विज्ञापन मंज़ूर नहीं किया, इसलिए वह नहीं चल रहा। उसे ठीक करके दोबारा भेजें।");
    expect(metaProblems({ adStates: ["rejected", "rejected"] })[0].hi).toContain("2 विज्ञापन");
  });

  it("claims nothing for the recorded healthy account, an active account, or what was not read", () => {
    expect(metaProblems({ spendCapPaise: paise(funding.spend_cap), amountSpentPaise: paise(funding.amount_spent) })).toEqual([]);
    expect(metaProblems({ accountStatus: 1, spendCapPaise: 0, amountSpentPaise: 500000, adStates: ["approved", "pending"] })).toEqual([]);
    expect(metaProblems({})).toEqual([]);
    expect(metaProblems({ accountStatus: null })).toEqual([]);
  });

  it("lists the problem that stops every ad first", () => {
    const kinds = metaProblems({ accountStatus: 2, spendCapPaise: 100, amountSpentPaise: 100, adStates: ["rejected"] }).map((p) => p.kind);
    expect(kinds).toEqual(["account_disabled", "spend_limit", "ad_rejected"]);
  });
});
