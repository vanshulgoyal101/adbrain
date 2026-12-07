import { marketFor } from "@/domain/market";

/** #3510: radii are stored in km; a US owner reads and sets them in miles. `unitWord` is the translated unit. */
export function radiusDisplay(km: number, country: string | null | undefined, unitWord: (unit: "km" | "mi") => string): { n: number; unit: string } {
  const miles = marketFor(country).distanceUnit === "mi";
  return { n: miles ? Math.round(km * 0.621371) : km, unit: unitWord(miles ? "mi" : "km") };
}
