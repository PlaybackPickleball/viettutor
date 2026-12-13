import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Defense in depth: never serve licensed masters / karaoke source / approved JSON
 * as static paths even if a host maps filesystem URLs.
 */
export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (
    path.startsWith("/data/sing/") ||
    path.startsWith("/data/karaoke/") ||
    path.startsWith("/private-media/") ||
    /\/audio\/vi\/karaoke\/[^/]+\/source(\/|$)/.test(path)
  ) {
    return new NextResponse("Not Found", { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/data/:path*",
    "/private-media/:path*",
    "/audio/vi/karaoke/:songId/source",
    "/audio/vi/karaoke/:songId/source/:path*",
  ],
};
