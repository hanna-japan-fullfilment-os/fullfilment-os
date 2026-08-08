import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * /api/v1/ routes authenticate via Bearer token or X-API-Key, never
 * cookies — so they skip updateSession's session-cookie refresh
 * entirely (unnecessary overhead for a pure API request) and instead
 * get CORS headers, which is what actually makes this API reachable
 * from a browser-based frontend on a different origin (an iOS/Android
 * app or a server-to-server partner integration never needs this —
 * CORS is a browser-only mechanism. This is specifically what unblocks
 * a separately-hosted web frontend, e.g. one built in a tool like
 * Lovable, calling this API directly).
 *
 * Reflects the request's Origin back rather than a fixed value — this
 * is safe here specifically because origin is not the security
 * boundary for this API: the Bearer token / API key is. A request from
 * any origin still needs a valid token to do anything. If you want to
 * restrict this to specific known frontends later, replace the
 * reflection below with an allowlist check.
 */
function handleApiCors(request: NextRequest): NextResponse {
  const origin = request.headers.get("origin") ?? "*";
  const corsHeaders = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-API-Key",
    "Access-Control-Max-Age": "86400",
  };

  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: corsHeaders });
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(corsHeaders)) {
    response.headers.set(key, value);
  }
  return response;
}

export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/v1/")) {
    return handleApiCors(request);
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
