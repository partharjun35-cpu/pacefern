"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  CalendarRange,
  ChartNoAxesColumnIncreasing,
  Globe,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Loader2,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LanguageSwitcher } from "@/components/ui/language-switcher";
import { hasStoredTheme, useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/toast-provider";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { cn, formatDuration, initials } from "@/lib/utils";

import { useT } from "@/components/language-provider";

function makeNav(t: (k: string) => string) {
  return [
    {
      section: t("nav.workspace"),
      items: [
        { href: "/dashboard", label: t("nav.overview"), icon: LayoutDashboard, title: t("nav.overview") },
        { href: "/assistant", label: t("nav.aiAssistant"), icon: Sparkles, title: t("nav.aiAssistant"), badge: "AI" },
        { href: "/timetable", label: t("nav.timetable"), icon: CalendarRange, title: t("nav.timetable") },
        { href: "/tasks", label: t("nav.tasks"), icon: ListChecks, title: t("nav.tasks") },
        { href: "/exams", label: t("nav.exams"), icon: GraduationCap, title: t("nav.exams") },
        { href: "/progress", label: t("nav.progress"), icon: ChartNoAxesColumnIncreasing, title: t("nav.progress") },
        { href: "/notes", label: t("nav.notes"), icon: NotebookPen, title: t("nav.notes") },
        { href: "/resources", label: t("nav.resources"), icon: Globe, title: t("nav.resources") },
      ],
    },
    {
      section: t("nav.account"),
      items: [{ href: "/settings", label: t("nav.settings"), icon: Settings, title: t("nav.settings") }],
    },
  ];
}

function SidebarContent({
  profile,
  onNavigate,
  onSignOut,
  signingOut,
}: {
  profile: Profile;
  onNavigate?: () => void;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const pathname = usePathname();
  const t = useT();
  const NAV = makeNav(t);
  const name = profile.full_name || profile.email.split("@")[0] || "Student";

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo href="/dashboard" />
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {NAV.map((group) => (
          <div key={group.section}>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted/80">
              {group.section}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all duration-200",
                        active
                          ? "bg-accent-soft text-ink"
                          : "text-ink-2 hover:bg-panel-2 hover:text-ink",
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-[#8b7cf6] to-[#5b9dff]" />
                      )}
                      <Icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 transition-colors",
                          active ? "text-accent" : "text-muted group-hover:text-ink-2",
                        )}
                        strokeWidth={active ? 2.2 : 1.9}
                      />
                      <span className="flex-1">{item.label}</span>
                      {"badge" in item && item.badge && (
                        <span className="rounded-md bg-gradient-to-r from-[#7c6cf6] to-[#5b8dff] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-white">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 p-3">
        <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#7c6cf6]/15 via-panel-2 to-[#5b9dff]/10 p-4">
          <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-accent/25 blur-2xl" />
          <div className="relative flex items-center gap-2 text-xs font-bold text-ink">
            <Target className="h-4 w-4 text-accent" />
            Daily study goal
          </div>
          <p className="relative mt-1.5 text-[11px] leading-5 text-ink-2">
            {formatDuration(profile.daily_goal_minutes)} of focused study each day. Small steps add up.
          </p>
          <Link
            href="/assistant"
            onClick={onNavigate}
            className="relative mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-accent transition hover:gap-2.5"
          >
            <Bot className="h-3.5 w-3.5" />
            Ask the study assistant
          </Link>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-line bg-panel-2 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-xs font-extrabold text-white">
            {initials(profile.full_name, profile.email)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-ink">{name}</p>
            <p className="truncate text-[10px] text-muted">{profile.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            disabled={signingOut}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-panel-3 hover:text-ink"
            aria-label="Sign out"
            title="Sign out"
          >
            {signingOut ? <Loader2 className="spinner h-4 w-4" /> : <LogOut className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const t = useT();
  const NAV = useMemo(() => makeNav(t), [t]);

  useEffect(() => {
    if (!hasStoredTheme()) setTheme(profile.theme);
  }, [profile.theme, setTheme]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const pageTitle = useMemo(() => {
    for (const group of NAV) {
      for (const item of group.items) {
        if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return item.title;
      }
    }
    return "Pacefern";
  }, [pathname, NAV]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.push("/login");
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not sign out. Please try again.", "error");
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] border-r border-line bg-sidebar/85 backdrop-blur-xl lg:block">
        <SidebarContent profile={profile} onSignOut={handleSignOut} signingOut={signingOut} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="animate-fade absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-enter absolute inset-y-0 left-0 w-[280px] max-w-[86vw] border-r border-line bg-sidebar shadow-[var(--shadow-pop)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="icon-btn absolute right-3 top-3.5 z-10 h-8 w-8 rounded-lg"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent
              profile={profile}
              onNavigate={() => setMobileOpen(false)}
              onSignOut={handleSignOut}
              signingOut={signingOut}
            />
          </aside>
        </div>
      )}

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-canvas/75 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="icon-btn lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <Logo href="/dashboard" compact />
            </div>
            <div className="hidden min-w-0 lg:block">
              <p className="text-[11px] font-semibold text-muted">{t("nav.workspace")}</p>
              <p className="truncate text-sm font-bold tracking-tight text-ink">{pageTitle}</p>
            </div>
            <p className="truncate text-sm font-bold tracking-tight text-ink lg:hidden">{pageTitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/assistant" className="btn btn-secondary btn-sm hidden sm:inline-flex">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              Ask AI
            </Link>
            <LanguageSwitcher />
            <ThemeToggle />
            <Link
              href="/settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-[11px] font-extrabold text-white transition hover:brightness-110"
              aria-label="Open profile settings"
              title="Profile settings"
            >
              {initials(profile.full_name, profile.email)}
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        <footer className="mx-auto w-full max-w-[1400px] px-4 pb-6 text-center text-[11px] text-muted sm:px-6 lg:px-8">
          <p>
            Built by <span className="font-semibold text-ink">Parth Joshi</span>, founder ·{" "}
            <a href="mailto:parthjoshiworks@gmail.com" className="font-semibold text-accent underline underline-offset-2">
              parthjoshiworks@gmail.com
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}
