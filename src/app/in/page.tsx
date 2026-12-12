import type { Metadata } from "next";
import { MarketingHome } from "@/components/marketing-home";
import { JsonLd } from "@/components/json-ld";
import { faqSchema } from "@/lib/seo/jsonLd";

export const metadata: Metadata = { alternates: { canonical: "/in" } };

// #3605: the India home page, moved from / when the Canada page became the home page.
// #1376: static, so the CDN serves prospects; the proxy (src/lib/supabase/middleware.ts) redirects signed-in owners.
export default function Home() {
  return (
    <>
      <JsonLd data={faqSchema()} />
      <MarketingHome />
    </>
  );
}
