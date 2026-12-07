// An offer that reads as an instruction to us ("create christmas ad") is a stray brief typed into the wrong box (#3501).
const INSTRUCTION = /^\s*(create|make|generate|design|write|build|produce|give me|promote|feature)\b/i;

export const OFFER_AS_REQUEST_MESSAGE =
  "That reads like a request for an ad, not an offer. Say what customers get, like a free visit or a price.";

export function offerReadsAsRequest(offer: string | null | undefined): boolean {
  return INSTRUCTION.test(offer ?? "");
}
