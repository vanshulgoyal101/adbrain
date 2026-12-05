import type { BrandContext } from "@/lib/templates/ads";

export const MAX_BRIEF_CHARS = 2_000;
const MAX_FIELD_CHARS = 1_000;
const MAX_LIST_ITEMS = 10;

export function boundedBrand(brand: BrandContext): BrandContext {
  const boundedList = (items?: string[]) => items?.slice(0, MAX_LIST_ITEMS).map((item) => item.slice(0, MAX_FIELD_CHARS));
  return {
    ...brand,
    name: brand.name.slice(0, MAX_FIELD_CHARS),
    description: brand.description?.slice(0, MAX_FIELD_CHARS),
    brand_voice: brand.brand_voice?.slice(0, MAX_FIELD_CHARS),
    target_audience: brand.target_audience?.slice(0, MAX_FIELD_CHARS),
    usps: boundedList(brand.usps),
    offers: boundedList(brand.offers),
    languages: boundedList(brand.languages),
    locations: boundedList(brand.locations),
  };
}
