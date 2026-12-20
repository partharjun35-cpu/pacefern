import type { Metadata } from "next";
import { AuthShell, SetupNotice } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/auth-forms";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell>
      {isSupabaseConfigured() ? (
        <SignupForm next={typeof params.next === "string" ? params.next : undefined} />
      ) : (
        <SetupNotice />
      )}
    </AuthShell>
  );
}
