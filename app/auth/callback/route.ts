import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sanitizeNextPath } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = sanitizeNextPath(searchParams.get("next"));
  // Build absolute URLs from the configured public origin (or the request
  // origin as a fallback) so we never redirect to a host supplied by the caller.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const requestOrigin = request.nextUrl.origin;
  const appOrigin =
    (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "") ||
    (forwardedHost && forwardedProto ? `${forwardedProto}://${forwardedHost}` : requestOrigin);

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${appOrigin}/login`);
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (!code && !(tokenHash && type)) {
    return NextResponse.redirect(`${appOrigin}/login?error=missing_code`);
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
      return NextResponse.redirect(`${appOrigin}/dashboard`);
    }
    return NextResponse.redirect(destination);
  } catch {
    return NextResponse.redirect(`${appOrigin}/login?error=auth_callback`);
  }
}
