import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  const profile: Profile = (data as Profile | null) ?? {
    id: user.id,
    email: user.email ?? "",
    full_name: (user.user_metadata?.full_name as string | undefined) ?? "",
    school: "",
    grade: "",
    daily_goal_minutes: 120,
    weekly_goal_minutes: 840,
    theme: "dark",
    notify_exam_reminders: true,
    notify_daily_summary: true,
    notify_overdue_tasks: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return <AppShell profile={profile}>{children}</AppShell>;
}
