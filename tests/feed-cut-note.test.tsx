// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FeedCutNote } from "@/components/campaigns/feed-cut-note";
import { campaignsTranslator } from "@/i18n/words";
import { feedCut } from "@/lib/campaign/feed-cut";
import hi from "../messages/hi.json";

const hiWords = { locale: "hi", messages: hi.campaigns } as unknown as Parameters<typeof campaignsTranslator>[0];
const enT = campaignsTranslator();
const hiT = campaignsTranslator(hiWords);

const enShort = "Free solar site visit in Jaipur. Book today.";
const enLong = `Get a free rooftop solar site visit in Jaipur this week. ${"Our team checks your roof, bill and subsidy. ".repeat(3)}`;
const hiShort = "जयपुर में मुफ़्त सोलर विज़िट। आज बुक करें।";
const hiLong = `इस हफ़्ते जयपुर में अपनी छत के लिए मुफ़्त सोलर साइट विज़िट पाएँ। ${"हमारी टीम आपकी छत, बिल और सब्सिडी जाँचती है। ".repeat(3)}`;

describe("feed cut (#3309)", () => {
  it("is quiet at or under each limit, in English and Hindi", () => {
    expect(feedCut({ primary_text: enShort, headline: "Free solar visit" })).toEqual({ primary: null, headline: null });
    expect(feedCut({ primary_text: "a".repeat(125), headline: "b".repeat(40) })).toEqual({ primary: null, headline: null });
    expect(feedCut({ primary_text: hiShort, headline: "मुफ़्त सोलर विज़िट" })).toEqual({ primary: null, headline: null });
  });

  it("shows what comes before the cut when over, counting visible characters", () => {
    const cut = feedCut({ primary_text: enLong, headline: "c".repeat(41) });
    expect(cut.primary).toBe(enLong.trim().slice(0, 125).trimEnd());
    expect(cut.headline).toBe("c".repeat(40));
    const hindi = feedCut({ primary_text: hiLong, headline: "क्ष".repeat(41) });
    expect([...new Intl.Segmenter("hi", { granularity: "grapheme" }).segment(hindi.primary ?? "")].length).toBeLessThanOrEqual(125);
    expect(hiLong.startsWith(hindi.primary ?? "x")).toBe(true);
    expect(hindi.headline).toBe("क्ष".repeat(40));
  });

  it("renders the note in English and Hindi, and nothing when the text fits", () => {
    const { container, rerender } = render(<FeedCutNote tc={enT} ads={[{ id: "a", headline: "Short", primary_text: enShort }]} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<FeedCutNote tc={enT} ads={[{ id: "a", headline: "h".repeat(45), primary_text: enLong }]} />);
    expect(screen.getByText(/See more/)).toBeInTheDocument();
    expect(screen.getByText(/headline over 40/)).toBeInTheDocument();
    rerender(<FeedCutNote tc={hiT} ads={[{ id: "a", headline: "short", primary_text: hiLong }]} />);
    expect(screen.getByText(/और देखें/)).toBeInTheDocument();
    expect(screen.getByText(/125 अक्षरों/)).toBeInTheDocument();
  });
});
