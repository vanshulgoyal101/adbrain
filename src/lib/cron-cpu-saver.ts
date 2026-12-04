import { NextResponse } from "next/server";

/**
 * #2899: CPU_SAVER=1 turns every non-core cron (advisory health, scoreboard, daily WhatsApp) into an instant 204,
 * so a Vercel Active CPU allowance running low can be protected with one env change. Core crons never call this.
 * Call it after the bearer check so unauthenticated callers still get 401.
 */
export function cpuSaverResponse(): NextResponse | null {
  return process.env.CPU_SAVER === "1" ? new NextResponse(null, { status: 204 }) : null;
}
