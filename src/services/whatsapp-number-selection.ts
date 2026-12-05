import { maskWhatsAppNumber, maskedWhatsAppNumberPattern } from "@/lib/meta-shared/whatsapp-status-shared";

export function wantedWhatsAppMask(number: string): string {
  return number && !maskedWhatsAppNumberPattern.test(number) ? maskWhatsAppNumber(number) : number;
}
