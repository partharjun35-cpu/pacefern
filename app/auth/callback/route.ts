import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sanitizeNextPath } from "@/lib/utils";

function withClearedIntent(response: NextResponse): NextResponse {
  response.cookies.set("pf_auth_intent", "", { maxAge: 0, path: "/" });
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = sanitizeNextPath(searchParams.get("next"));
  // Build absolute URLs from the configured public origin (or the request
  // origin as a fallback) so we never redirect to a host supplied by the caller.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const requestOrigin = request.nextUrl.origin;
  const requestOriginFromHost =
    forwardedHost && forwardedProto ? `${forwardedProto}://${forwardedHost}` : requestOrigin;
  const configuredOrigin = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");
  // Use the configured public URL only when it matches the host that actually
  // served this request. A stale deployment URL must not send the new session
  // cookie to a different domain.
  let appOrigin = requestOriginFromHost;
  if (configuredOrigin) {
    try {
      if (new URL(configuredOrigin).host === new URL(requestOriginFromHost).host) {
        appOrigin = configuredOrigin;
      }
    } catch {
      appOrigin = requestOriginFromHost;
    }
  }

  if (!isSupabaseConfigured()) {
    return withClearedIntent(NextResponse.redirect(`${appOrigin}/login`));
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (!code && !(tokenHash && type)) {
    return withClearedIntent(NextResponse.redirect(`${appOrigin}/login?error=missing_code`));
  }

  const supabase = await createClient();

  try {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (error) throw error;
    }

    // If the link opened in a different browser, the session cookie is set here and the
    // user continues to the protected page or the password reset form.
    const destination = new URL(next, appOrigin);
    if (destination.origin !== new URL(appOrigin).origin) {
      return withClearedIntent(NextResponse.redirect(`${appOrigin}/dashboard`));
    }
    return withClearedIntent(NextResponse.redirect(destination));
  } catch {
    return withClearedIntent(NextResponse.redirect(`${appOrigin}/login?error=auth_callback`));
  }
}
