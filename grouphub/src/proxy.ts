import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Optimistic check only: send visitors without a session cookie to /login.
 * Real authorisation happens on the server in src/lib/viewer.ts.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // /api/public: endpoints the company websites call (enquiry forms).
  // /api/cron: the hourly jobs, which check their own secret.
  const isPublic =
    pathname.startsWith("/login") || pathname.startsWith("/api/auth") || pathname.startsWith("/api/public/") || pathname.startsWith("/api/cron/");
  if (!isPublic && !getSessionCookie(request)) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|brand/|favicon.ico).*)"],
};
