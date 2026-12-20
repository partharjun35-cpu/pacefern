import type { Metadata } from "next";
import { AuthShell, SetupNotice } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Choose a new password" };
export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
  return <AuthShell>{isSupabaseConfigured() ? <ResetPasswordForm /> : <SetupNotice />}</AuthShell>;
}
