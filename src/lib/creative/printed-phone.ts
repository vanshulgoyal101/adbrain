/**
 * #3541: a picture keeps the phone it was drawn with. Review checks every picture against the
 * business's current phone and market, so an old +91 number never ships for a US or Canadian business.
 */
import { marketFor } from "@/domain/market";
import { printedNumberDiffers } from "./chat-number";

const digits = (value: string) => value.replace(/\D/g, "");

export type PrintedPhoneProblem = { blocking: boolean; message: string };

/** E.164 digits of the Brand phone, assuming the market's country code when it has none. */
function businessDigits(phone: string | null | undefined, dialCode: string): string {
  const all = digits(phone ?? "");
  if (!all) return "";
  return phone!.trim().startsWith("+") ? all : `${dialCode}${all.replace(/^0+/, "")}`;
}

export function printedPhoneProblem(
  creatives: ReadonlyArray<{ approved: boolean; printedPhone?: string | null }>,
  business: { phone: string | null; country?: string | null },
  /** A WhatsApp ad prints the chat's number, so only its country is checked, never the Brand phone. */
  whatsapp = false,
): PrintedPhoneProblem | null {
  const market = marketFor(business.country);
  const own = businessDigits(business.phone, market.dialCode);
  let different = false;
  for (const creative of creatives) {
    const printed = creative.printedPhone?.trim();
    if (!creative.approved || !printed) continue;
    if (printed.startsWith("+") && !digits(printed).startsWith(market.dialCode)) {
      if (whatsapp) return { blocking: true, message: `The pictures show the WhatsApp number ${printed}, a phone from another country than your business (+${market.dialCode}). Choose a WhatsApp number from your market.` };
      return { blocking: true, message: `A picture shows ${printed}, a phone from another country than your business (+${market.dialCode}). Set the ad aside or edit the phone on its picture.` };
    }
    if (!whatsapp && own && printedNumberDiffers(printed, own)) different = true;
  }
  return different ? { blocking: false, message: "A picture still shows a different phone from your Brand phone. Edit the phone on its picture, or set the ad aside." } : null;
}
