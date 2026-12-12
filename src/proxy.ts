import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Cron routes authenticate their own bearer token, and public pages have no session-dependent work.
    // Keep session refresh for the homepage redirect, protected app routes, and independently guarded APIs.
    "/((?!api/cron(?:/|$)|_next/static|_next/image|favicon.ico|(?:login|privacy|terms|data-deletion|guides|ideas|for|in|ca)(?:/|$)|connect/meta/waiting(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|woff2)$).*)",
  ],
};
