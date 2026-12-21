import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, SetupNotice } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/auth-forms";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sanitizeNextPath } from "@/lib/utils";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();

  if (configured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user && !params.error) redirect(sanitizeNextPath(typeof params.next === "string" ? params.next : undefined));
  }

  return (
    <AuthShell>
      {configured ? (
        <>
          {params.error && (
            <div className="mb-4 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-3 text-[13px] font-medium leading-5 text-rose-500">
              {params.error === "missing_code"
                ? "This confirmation link is incomplete. Open the latest link from your inbox, or sign in if you already confirmed your email."
                : "We could not finish signing you in from that email link. If you already confirmed your email, sign in below. Otherwise, open the latest link from your inbox."}
            </div>
          )}
          <LoginForm next={typeof params.next === "string" ? params.next : undefined} />
        </>
      ) : (
        <SetupNotice />
      )}
    </AuthShell>
  );
}
