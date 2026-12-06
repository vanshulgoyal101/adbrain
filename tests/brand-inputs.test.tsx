// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ColorField } from "@/components/ui/color-field";
import { TokenField } from "@/components/ui/token-field";
import { BRAND_FONTS, brandFontId, fontFamilyFor } from "@/lib/brand/fonts";
import {
  isValidEmail,
  isValidHttpUrl,
  isValidPhone,
  isValidWebsite,
  normalizeWebsite,
  validateBrandFields,
} from "@/lib/brand/validation";

describe("brand fonts", () => {
  it("maps every choice to a family the renderer can resolve", () => {
    for (const font of BRAND_FONTS) {
      expect(["sans-serif", "serif", "monospace"]).toContain(font.cssFamily);
      expect(fontFamilyFor(font.id)).toBe(font.cssFamily);
    }
  });

  it("falls back for free-text fonts saved before the picker existed", () => {
    // Older brands stored things like "Inter", which Satori cannot resolve.
    expect(fontFamilyFor("Inter")).toBe("sans-serif");
    expect(fontFamilyFor(null)).toBe("sans-serif");
    expect(brandFontId("Inter")).toBe("sans");
    expect(brandFontId("serif")).toBe("serif");
  });
});

describe("brand validation", () => {
  it("accepts real emails and rejects malformed ones", () => {
    expect(isValidEmail("hello@cedarridgechiro.com")).toBe(true);
    expect(isValidEmail("a.b+tag@sub.example.co.uk")).toBe(true);
    for (const bad of ["hello@", "@x.com", "no-at.com", "a b@x.com", "a@b"]) {
      expect(isValidEmail(bad), bad).toBe(false);
    }
  });

  it("allows a bare domain for websites but not for logo URLs", () => {
    // hostFromUrl() prepends the scheme, so bare domains are legitimate.
    expect(isValidWebsite("solaride.in")).toBe(true);
    expect(isValidWebsite("https://solaride.in")).toBe(true);
    expect(isValidWebsite("not a site")).toBe(false);
    // A logo is used directly as an <img src>, so it needs a real URL.
    expect(isValidHttpUrl("cdn.example.com/logo.png")).toBe(false);
    expect(isValidHttpUrl("https://cdn.example.com/logo.png")).toBe(true);
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false);
  });

  it("stores a typed domain as a full https link, keeping www and paths (#470)", () => {
    expect(normalizeWebsite("vanshul.com")).toBe("https://vanshul.com");
    expect(normalizeWebsite("  www.solaride.in ")).toBe("https://www.solaride.in");
    expect(normalizeWebsite("solaride.in/rooftop-solar?ref=ad")).toBe("https://solaride.in/rooftop-solar?ref=ad");
    expect(normalizeWebsite("vanshul.com:8080/solar")).toBe("https://vanshul.com:8080/solar");
    expect(normalizeWebsite("http://cedarridgechiro.com")).toBe("http://cedarridgechiro.com");
    expect(normalizeWebsite("HTTPS://Cedarridgechiro.com/Book")).toBe("HTTPS://Cedarridgechiro.com/Book");
    expect(normalizeWebsite("")).toBeNull();
    expect(normalizeWebsite(null)).toBeNull();
  });

  it("rejects garbage and non-web schemes instead of guessing a link (#470)", () => {
    for (const value of ["not a site", "javascript:alert(1)", "mailto:owner@vanshul.com", "ftp://files.vanshul.com", "localhost:3000", "https://", "https://user:pass@example.com", "https://user@example.com", "user:secret@example.com", "http://-bad.com", "bad-.example.com"]) {
      expect(normalizeWebsite(value), value).toBeNull();
      expect(isValidWebsite(value), value).toBe(false);
    }
  });

  it("checks phone digit counts", () => {
    expect(isValidPhone("+1 512 555 0134")).toBe(true);
    expect(isValidPhone("+91 98765 43210")).toBe(true);
    expect(isValidPhone("12345")).toBe(false);
    expect(isValidPhone("call me")).toBe(false);
  });

  it("ignores empty optional fields and reports each problem once", () => {
    expect(validateBrandFields({})).toEqual([]);
    expect(validateBrandFields({ email: "", website: "" })).toEqual([]);
    const issues = validateBrandFields({ email: "nope", phone: "abc" });
    expect(issues.map((i) => i.field).sort()).toEqual(["email", "phone"]);
  });
});

describe("<ColorField>", () => {
  it("keeps the swatch and hex box in sync", async () => {
    const onChange = vi.fn();
    render(
      <ColorField name="primary_color" value="#0F766E" onChange={onChange} />,
    );
    const swatch = screen.getByLabelText(/pick colour/i) as HTMLInputElement;
    expect(swatch.value).toBe("#0f766e");
  });

  it("flags an unusable hex instead of silently ignoring it", () => {
    render(<ColorField name="primary_color" value="teal-ish" onChange={vi.fn()} />);
    expect(screen.getByText(/use a hex colour/i)).toBeInTheDocument();
  });

  it("shows no error while the field is empty", () => {
    render(<ColorField name="primary_color" value="" onChange={vi.fn()} />);
    expect(screen.queryByText(/use a hex colour/i)).not.toBeInTheDocument();
  });
});

describe("<TokenField>", () => {
  it("adds a value on Enter and keeps the newline-separated contract", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TokenField name="languages" value="English" onChange={onChange} placeholder="Add" />,
    );
    await user.type(screen.getByPlaceholderText("Add"), "Hindi{Enter}");
    expect(onChange).toHaveBeenCalledWith("English\nHindi");
  });

  it("renders existing values as removable chips", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TokenField name="languages" value={"English\nHindi"} onChange={onChange} />,
    );
    await user.click(screen.getByRole("button", { name: /remove english/i }));
    expect(onChange).toHaveBeenCalledWith("Hindi");
  });

  it("refuses duplicates regardless of case", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TokenField name="languages" value="English" onChange={onChange} placeholder="Add" />,
    );
    await user.type(screen.getByPlaceholderText("Add"), "english{Enter}");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("submits the raw newline-separated value for the server action", () => {
    const { container } = render(
      <TokenField name="languages" value={"English\nHindi"} onChange={vi.fn()} />,
    );
    const hidden = container.querySelector<HTMLInputElement>(
      'input[type="hidden"][name="languages"]',
    );
    expect(hidden?.value).toBe("English\nHindi");
  });
});

describe("normalizeWebsite host rule (#3399)", () => {
  it("gives a bare and a schemed Devanagari site the same answer", () => {
    expect(normalizeWebsite("shop.बिज़नेस") !== null).toBe(normalizeWebsite("https://shop.बिज़नेस") !== null);
    expect(normalizeWebsite("shop.बिज़नेस")).toBe("https://shop.बिज़नेस");
    expect(normalizeWebsite("https://मेरी-दुकान.भारत")).not.toBeNull();
  });
  it.each([
    "http://localhost:3000", "localhost", "https://127.0.0.1", "http://192.168.1.4/x",
    "https://shop.internal", "https://printer.local", "https://intranet", "https://[::1]/",
  ])("refuses %s", (input) => {
    expect(normalizeWebsite(input)).toBeNull();
  });
  it("keeps ordinary sites", () => {
    expect(normalizeWebsite("solaride.in/solar")).toBe("https://solaride.in/solar");
    expect(normalizeWebsite("https://shop.example.co.uk")).toBe("https://shop.example.co.uk");
  });
});
