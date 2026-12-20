import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const runtime = "nodejs";

/**
 * Permanently delete the signed-in user's account and all of their data.
 *
 * Uses the caller's own Supabase session (no service_role key in the app).
 * A `delete_own_account()` SQL function, created by supabase/schema.sql with
 * SECURITY DEFINER, removes the auth user row. Every table's foreign keys use
 * ON DELETE CASCADE on auth.users(id), so profiles, subjects, chapters, tasks,
 * exams, exam_chapters, schedule_sessions and notes go with it.
 */
export async function DELETE() {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const { error: rpcError } = await supabase.rpc("delete_own_account");
    if (rpcError) {
      console.error("[account] delete_own_account failed:", rpcError.message);
      // Most likely cause: the database function has not been installed yet.
      const code = /could not find the function|schema cache/i.test(rpcError.message)
        ? "ACCOUNT_DELETE_NOT_INSTALLED"
        : "ACCOUNT_DELETE_FAILED";
      return NextResponse.json(
        {
          error:
            code === "ACCOUNT_DELETE_NOT_INSTALLED"
              ? "Account deletion is not set up in the database yet. Run supabase/schema.sql in the Supabase SQL Editor."
              : "Could not delete your account. Please try again.",
          code,
        },
        { status: 500 },
      );
    }

    // Clear the session cookies on this response too.
    try {
      await supabase.auth.signOut();
    } catch {
      // The user row is already gone; clearing cookies is best-effort.
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[account] unexpected error:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Could not delete your account. Please try again." }, { status: 500 });
  }
}
