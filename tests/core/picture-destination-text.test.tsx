import { describe, expect, it } from "vitest";
import type { ReactElement } from "react";
import { buildAdDesign } from "@/lib/creative/design";
import { AdComposite } from "@/lib/creative/render";

// #3593 (#2595): the words printed on the picture follow the destination: website prints the site and Meta's button
// words, WhatsApp keeps its chat ask, a form keeps the phone. Brief and copy are the recorded Create output shape.
const base = { name: "Cedar Ridge Chiropractic", website: "https://www.cedarridgespine.com/book", phone: "+91 98290 12345", locations: ["Jaipur"] };
const copy = { headline: "Back pain? Get a free spine check", primary_text: "Same-day appointments for new patients.", cta: "Book now" };

function texts(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) node.forEach((child) => texts(child, out));
  else if (node && typeof node === "object" && "props" in node) texts((node as ReactElement<{ children?: unknown }>).props.children, out);
  return out;
}
const printed = (brand: object, cta = copy.cta) => {
  const design = buildAdDesign({ brand: { ...base, ...brand }, copy: { ...copy, cta } });
  return { design, words: texts(AdComposite({ spec: { ...design, showCta: true } })).join(" | ") };
};

describe("words on the picture by destination", () => {
  it("website: the advertiser's domain and Meta's button, no phone, no WhatsApp", () => {
    const { design, words } = printed({ default_destination: "website" });
    expect(words).toContain("cedarridgespine.com");
    expect(words).toContain("Learn More");
    expect(words).not.toMatch(/WhatsApp|\+91|98290/i);
    expect(design).toMatchObject({ phone: null, contactLabel: null, ctaLabel: "Learn More" });
  });

  it.each([["Shop now", "Shop Now"], ["Sign up", "Sign Up"], ["Get Quote", "Learn More"]])("website button %s prints %s", (cta, label) => {
    expect(printed({ default_destination: "website" }, cta).design.ctaLabel).toBe(label);
  });

  it("website with no saved site prints no contact line", () => {
    expect(printed({ default_destination: "website", website: null }).design.contactLine).toBeNull();
  });

  it("WhatsApp: the chat ask, unchanged", () => {
    const { design, words } = printed({ default_destination: "whatsapp" });
    expect(words).toContain("Message us on WhatsApp");
    expect(design).toMatchObject({ contact: "whatsapp", ctaLabel: "Book now" });
  });

  it("form (US business): the phone, unchanged", () => {
    const { design, words } = printed({ country: "US", phone: "+1 512 555 0142" });
    expect(words).toContain("+1 512 555 0142");
    expect(words).not.toMatch(/WhatsApp/i);
    expect(design).toMatchObject({ contact: "phone", ctaLabel: "Book now" });
  });
});
