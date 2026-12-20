import type { Metadata } from "next";
import { AuthShell, SetupNotice } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Reset password" };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return <AuthShell>{isSupabaseConfigured() ? <ForgotPasswordForm /> : <SetupNotice />}</AuthShell>;
}
