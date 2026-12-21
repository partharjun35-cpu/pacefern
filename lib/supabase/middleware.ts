import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAnonKey, getSupabaseUrl, isSupabaseConfigured } from "@/lib/supabase/config";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/assistant",
  "/timetable",
  "/tasks",
  "/exams",
  "/progress",
  "/notes",
  "/settings",
];

const AUTH_PAGES = ["/login", "/signup", "/forgot-password"];

export async function updateSession(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let user = null;
  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch {
    user = null;
  }

  const path = request.nextUrl.pathname;

  // Supabase falls back to the Site URL when a redirect URL is not in its
  // allow list. In that case the auth code or token hash lands on the home
  // page (or another page) instead of /auth/callback. Forward it so the
  // session is still created and the user does not have to sign in again.
  const authCode = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const otpType = request.nextUrl.searchParams.get("type");
  if (path !== "/auth/callback" && !path.startsWith("/api/") && (authCode || (tokenHash && otpType))) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    url.search = "";
    if (authCode) url.searchParams.set("code", authCode);
    if (tokenHash) url.searchParams.set("token_hash", tokenHash);
    if (otpType) url.searchParams.set("type", otpType);
    const requestedNext = request.nextUrl.searchParams.get("next");
    const intent = request.cookies.get("pf_auth_intent")?.value;
    const isRecovery = otpType === "recovery" || intent === "recovery";
    const next = requestedNext || (isRecovery ? "/reset-password" : "/dashboard");
    url.searchParams.set("next", next);
    const redirect = NextResponse.redirect(url);
    redirect.cookies.set("pf_auth_intent", "", { maxAge: 0, path: "/" });
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  const isProtected = PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  const isAuthPage = AUTH_PAGES.includes(path);

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  if (isAuthPage && user && !request.nextUrl.searchParams.has("next")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
