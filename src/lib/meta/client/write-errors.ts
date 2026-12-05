import { MetaError } from "../errors";
import { ConnectionAccessError } from "../connection-access-error";

/**
 * #2395: a status write was sent but Meta's answer was lost (timeout, dropped connection, 5xx) or the read-back
 * failed, so Meta may have made the change. Never report it as "nothing changed" or retry it blindly.
 */
export class MetaWriteUncertainError extends MetaError {
  constructor(readonly original: unknown) {
    super("Meta didn't confirm the change.", original instanceof MetaError ? original.status : undefined,
      original instanceof MetaError ? original.code : undefined, original instanceof MetaError ? original.subcode : undefined,
      original instanceof MetaError ? original.details : undefined);
    this.name = "MetaWriteUncertainError";
  }
}

/** Connection failures that happen before a request can reach Meta (no address, connection refused). */
const NOT_SENT_CODES = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED"]);

/** Meta answered the write and refused it (any 4xx), or it never left AdBrain: nothing changed. */
export function writeDefinitelyRefused(error: unknown): boolean {
  if (error instanceof ConnectionAccessError) return true;
  const cause = error instanceof TypeError ? (error.cause as { code?: unknown } | undefined) : undefined;
  if (typeof cause?.code === "string" && NOT_SENT_CODES.has(cause.code)) return true;
  return error instanceof MetaError && error.status !== undefined && error.status >= 400 && error.status < 500;
}

/**
 * #735: a create that failed after Meta made the campaign but before any ad set, where AdBrain then
 * deleted that empty PAUSED campaign and Meta confirmed it. Nothing is left in Meta.
 */
export class MetaCreateRolledBackError extends MetaError {
  constructor(readonly campaignId: string, readonly original: unknown) {
    super(`${original instanceof Error ? original.message : "Campaign creation failed"} (the empty paused campaign ${campaignId} was deleted; nothing is left in Meta)`,
      original instanceof MetaError ? original.status : undefined, original instanceof MetaError ? original.code : undefined,
      original instanceof MetaError ? original.subcode : undefined, original instanceof MetaError ? original.details : undefined);
    this.name = "MetaCreateRolledBackError";
  }
}
