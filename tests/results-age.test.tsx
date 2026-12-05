// @vitest-environment jsdom
// #3056: results older than a day say the date, and "updating now" only while a refresh runs.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ResultsAge } from "@/components/campaign-card-results";
import { campaignsTranslator } from "@/i18n/words";

const tc = campaignsTranslator();
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

describe("ResultsAge", () => {
  it("keeps the relative age for numbers under a day old", () => {
    render(<ResultsAge fetchedAt={hoursAgo(2)} updating={false} tc={tc} />);
    expect(screen.getByText(/^Updated /)).toBeInTheDocument();
  });

  it("says the date and that it is updating now once results are over a day old", () => {
    render(<ResultsAge fetchedAt={hoursAgo(24 * 21)} updating tc={tc} />);
    expect(screen.getByText(/^Last updated .+, updating now$/)).toBeInTheDocument();
  });

  it("does not claim a refresh that is not running", () => {
    render(<ResultsAge fetchedAt={hoursAgo(24 * 21)} updating={false} tc={tc} />);
    const line = screen.getByText(/^Last updated /);
    expect(line).not.toHaveTextContent("updating now");
  });
});
