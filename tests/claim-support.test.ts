import { describe, expect, it } from "vitest";
import { affirmedInFact } from "@/lib/creative/claim-support";
import { citesTerm, claimedTerms } from "@/lib/creative/concept-claims";

// #687: the shared rule both the Assistant (#613) and Create use for "does this Brand fact state the offer?".
const states = (fact: string, term = "free") => affirmedInFact(fact, fact.toLowerCase().indexOf(term), term);

describe("affirmedInFact (#687)", () => {
  it.each(["Free site survey, no obligation", "Free survey (not for commercial sites)", "Get a free assessment"])("%s states it", (fact) => {
    expect(states(fact)).toBe(true);
  });
  it.each(["No free survey", "Site survey isn't free", "Avoid free offers", "Free survey no longer offered", "Free survey not available this month"])("%s does not", (fact) => {
    expect(states(fact)).toBe(false);
  });

  // #767 (CTO): a withdrawal later in the same sentence still withdraws, even after a comma.
  it.each([
    ["$49 exam, no longer offered", "$49"],
    ["$49.99 exam no longer offered", "$49.99"],
    ["Free survey, discontinued", "free"],
    ["Free survey for new homes, expired last month", "free"],
  ])("%s does not state %s", (fact, term) => {
    expect(affirmedInFact(fact, fact.toLowerCase().indexOf(term.toLowerCase()), term)).toBe(false);
  });
  it.each([
    ["Free survey. The old discount has ended.", "free"],
    ["$49 exam; the $99 package is discontinued", "$49"],
  ])("%s still states %s (the withdrawal is in another sentence)", (fact, term) => {
    expect(affirmedInFact(fact, fact.toLowerCase().indexOf(term.toLowerCase()), term)).toBe(true);
  });
});

// #3510: dollar prices need a Brand fact like rupee prices do.
describe("dollar prices are claims (#3510)", () => {
  it.each([
    ["Only CA$49 this week", "$49"], ["C$49 exam", "$49"], ["US$49 exam", "$49"], ["£49 exam", "£49"],
    ["Exam for 49 dollars", "$49"], ["49 USD per visit", "$49"], ["Exam for Rs 499", "₹499"],
  ])("%s claims %s", (text, term) => expect(claimedTerms(text)).toContain(term));
  it("a spelled dollar price is backed by the same amount in words, not by another amount", () => {
    expect(citesTerm("Exam is 49 USD", "$49")).toBe(true);
    expect(citesTerm("Exam is CA$49", "$49")).toBe(true);
    expect(citesTerm("Exam is CA$490", "$49")).toBe(false);
  });
  it.each(["Lose 10 pounds in a month", "Our 5 CAD designers", "Our CAD 3D layout"])("%s is not a price", (text) => expect(claimedTerms(text)).toEqual([]));
});
