import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const ROLE_HOME: Record<string, string> = {
  CUSTOMER: "/customer",
  WAREHOUSE: "/warehouse",
  ADMIN: "/admin",
};

const PROTECTED_PREFIXES = ["/customer", "/warehouse", "/admin"];
const PUBLIC_PATHS = ["/login", "/register"];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path.startsWith(p));
  const isPublicAuthPage = PUBLIC_PATHS.includes(path);

  // Not logged in, trying to reach a protected area -> send to login
  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirectTo", path);
    return NextResponse.redirect(url);
  }

  // Logged in, sitting on /login or /register -> send to their dashboard
  if (user && isPublicAuthPage) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const url = request.nextUrl.clone();
    url.pathname = ROLE_HOME[profile?.role ?? "CUSTOMER"];
    return NextResponse.redirect(url);
  }

  // Logged in, role-gating: prevent a CUSTOMER from loading /warehouse, etc.
  if (user && isProtected) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const role = profile?.role ?? "CUSTOMER";
    const allowedPrefix = ROLE_HOME[role];

    if (allowedPrefix && !path.startsWith(allowedPrefix) && role !== "ADMIN") {
      const url = request.nextUrl.clone();
      url.pathname = allowedPrefix;
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
