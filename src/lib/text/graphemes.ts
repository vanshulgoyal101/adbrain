const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** #3298: what the owner typed, in one canonical form (NFC), so a saved value equals what was shown. */
export const nfc = (value: string): string => value.normalize("NFC");

/** Characters as the owner sees them (a conjunct like क्ष or a matra is one), not UTF-16 units. */
export function graphemeCount(value: string): number {
  let count = 0;
  for (const _ of segmenter.segment(value)) count++;
  return count;
}

/** The first `max` visible characters; never cuts inside a conjunct, matra or emoji. */
export function clipGraphemes(value: string, max: number): string {
  if (value.length <= max) return value;
  let out = "";
  let count = 0;
  for (const { segment } of segmenter.segment(value)) {
    if (count === max) break;
    out += segment;
    count++;
  }
  return out;
}
