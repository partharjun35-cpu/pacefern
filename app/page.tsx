import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  CalendarRange,
  ChartNoAxesColumnIncreasing,
  CheckCircle2,
  GraduationCap,
  ListChecks,
  NotebookPen,
  Play,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LanguageSwitcher } from "@/components/ui/language-switcher";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

const FEATURES = [
  { icon: BrainCircuit, titleKey: "landing.feature.ai.title", textKey: "landing.feature.ai.text", tone: "from-violet-500/20 to-violet-500/5 text-violet-500" },
  { icon: CalendarRange, titleKey: "landing.feature.timetable.title", textKey: "landing.feature.timetable.text", tone: "from-sky-500/20 to-sky-500/5 text-sky-500" },
  { icon: ListChecks, titleKey: "landing.feature.tasks.title", textKey: "landing.feature.tasks.text", tone: "from-emerald-500/20 to-emerald-500/5 text-emerald-500" },
  { icon: GraduationCap, titleKey: "landing.feature.exams.title", textKey: "landing.feature.exams.text", tone: "from-amber-500/20 to-amber-500/5 text-amber-500" },
  { icon: ChartNoAxesColumnIncreasing, titleKey: "landing.feature.progress.title", textKey: "landing.feature.progress.text", tone: "from-fuchsia-500/20 to-fuchsia-500/5 text-fuchsia-500" },
  { icon: NotebookPen, titleKey: "landing.feature.notes.title", textKey: "landing.feature.notes.text", tone: "from-cyan-500/20 to-cyan-500/5 text-cyan-500" },
];

const STEPS = [
  { number: "01", titleKey: "landing.step.01.title", textKey: "landing.step.01.text" },
  { number: "02", titleKey: "landing.step.02.title", textKey: "landing.step.02.text" },
  { number: "03", titleKey: "landing.step.03.title", textKey: "landing.step.03.text" },
];

export default async function LandingPage() {
  let user = null;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const result = await supabase.auth.getUser();
      user = result.data.user;
    } catch {
      user = null;
    }
  }

  const lang = await getLang();
  const primaryHref = user ? "/dashboard" : "/signup";
  const primaryLabel = user ? t(lang, "landing.cta.openDashboard") : t(lang, "landing.cta.startFree");

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[900px] overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[560px] w-full max-w-[900px] -translate-x-1/2 rounded-full bg-[#7c6cf6]/20 blur-[130px]" />
        <div className="absolute right-0 top-24 h-[420px] w-[420px] max-w-full rounded-full bg-[#4f9bff]/15 blur-[120px] sm:-right-40" />
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at 50% 0%, black 10%, transparent 68%)",
            WebkitMaskImage: "radial-gradient(ellipse at 50% 0%, black 10%, transparent 68%)",
          }}
        />
      </div>

      <header className="relative z-20 mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-2 px-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-8 text-[13px] font-semibold text-ink-2 md:flex">
          <a href="#features" className="transition hover:text-ink">{t(lang, "landing.nav.features")}</a>
          <a href="#how-it-works" className="transition hover:text-ink">{t(lang, "landing.nav.howItWorks")}</a>
          <a href="#assistant" className="transition hover:text-ink">{t(lang, "landing.nav.assistant")}</a>
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          {user ? (
            <Link href="/dashboard" className="btn btn-primary btn-sm hidden sm:inline-flex sm:px-4 sm:py-2">
              Open dashboard <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                {t(lang, "common.signIn")}
              </Link>
              <Link href="/signup" className="btn btn-primary btn-sm hidden sm:inline-flex sm:px-4 sm:py-2">
                {t(lang, "landing.cta.start")}
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero */}
        <section className="mx-auto w-full max-w-7xl px-5 pb-10 pt-14 text-center sm:px-8 sm:pt-20">
          <div className="animate-enter mx-auto inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-line bg-panel/70 px-3.5 py-1.5 text-[11px] font-bold text-ink-2 backdrop-blur">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-white">
              <Sparkles className="h-2.5 w-2.5" />
            </span>
            {t(lang, "landing.hero.badge")}
            <span className="h-1 w-1 rounded-full bg-muted" />
            <span className="text-accent">{t(lang, "landing.hero.badge2")}</span>
          </div>

          <h1 className="animate-enter mx-auto mt-6 max-w-full break-words text-[40px] font-extrabold leading-[1.06] tracking-[-0.045em] text-ink sm:max-w-4xl sm:text-6xl lg:text-[72px]" style={{ animationDelay: "60ms" }}>
            {t(lang, "landing.hero.h1a")}
            <br />
            <span className="gradient-text">{t(lang, "landing.hero.h1b")}</span>
          </h1>
          <p className="animate-enter mx-auto mt-6 max-w-2xl text-[15px] leading-7 text-ink-2 sm:text-base" style={{ animationDelay: "120ms" }}>
            {t(lang, "landing.hero.p")}
          </p>
          <div className="animate-enter mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ animationDelay: "180ms" }}>
            <Link href={primaryHref} className="btn btn-primary btn-lg w-full sm:w-auto">
              {primaryLabel} <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#features" className="btn btn-secondary btn-lg w-full sm:w-auto">
              <Play className="h-3.5 w-3.5" /> {t(lang, "landing.cta.seeInside")}
            </a>
          </div>
          <p className="animate-enter mt-4 text-xs font-medium text-muted" style={{ animationDelay: "220ms" }}>
            {t(lang, "landing.trust")}
          </p>

          {/* Product preview */}
          <div className="animate-enter relative mx-auto mt-16 max-w-5xl overflow-hidden sm:mt-20" style={{ animationDelay: "260ms" }}>
            <div className="absolute inset-x-0 -top-10 bottom-0 rounded-[40px] bg-gradient-to-b from-[#7c6cf6]/25 to-transparent blur-3xl sm:-inset-x-10" />
            <div className="relative rounded-[26px] border border-line bg-panel/80 p-2 shadow-[var(--shadow-pop)] backdrop-blur-xl sm:rounded-[30px] sm:p-3">
              <div className="overflow-hidden rounded-[18px] border border-line bg-canvas text-left sm:rounded-[22px]">
                <div className="flex items-center gap-2 border-b border-line bg-panel/70 px-4 py-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="mx-auto rounded-md border border-line bg-panel-2 px-3 py-1 text-[10px] font-semibold text-muted">
                    {t(lang, "landing.preview.label")}
                  </span>
                  <span className="w-10" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[190px_1fr]">
                  <div className="hidden border-r border-line bg-sidebar/70 p-4 md:block">
                    <p className="mb-3 text-[9px] font-bold uppercase tracking-[0.18em] text-muted">{t(lang, "landing.preview.workspace")}</p>
                    <div className="space-y-1.5">
                      {[
                        { labelKey: "nav.overview", icon: Target, active: true },
                        { labelKey: "nav.aiAssistant", icon: Sparkles },
                        { labelKey: "nav.timetable", icon: CalendarRange },
                        { labelKey: "nav.tasks", icon: ListChecks },
                        { labelKey: "nav.exams", icon: GraduationCap },
                        { labelKey: "nav.progress", icon: ChartNoAxesColumnIncreasing },
                        { labelKey: "nav.notes", icon: NotebookPen },
                      ].map((item) => {
                        const Icon = item.icon;
                        return (
                          <div
                            key={item.labelKey}
                            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11px] font-semibold ${
                              item.active ? "bg-accent-soft text-ink" : "text-muted"
                            }`}
                          >
                            <Icon className={`h-3.5 w-3.5 ${item.active ? "text-accent" : ""}`} />
                            {t(lang, item.labelKey)}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="min-w-0 p-4 sm:p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent">Today&apos;s focus</p>
                        <h3 className="mt-1 text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                          A clear plan for today.
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl border border-line bg-panel-2 px-3 py-2 text-[10px] font-semibold text-ink-2">
                        <Timer className="h-3.5 w-3.5 text-accent" /> 45 min focus blocks
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {[
                        { icon: Sparkles, label: "AI study help", value: "5 modes" },
                        { icon: CalendarRange, label: "Smart sessions", value: "Auto-planned" },
                        { icon: GraduationCap, label: "Exam prep", value: "Countdowns" },
                      ].map((stat) => {
                        const Icon = stat.icon;
                        return (
                          <div key={stat.label} className="rounded-xl border border-line bg-panel px-3.5 py-3">
                            <Icon className="h-4 w-4 text-accent" />
                            <p className="mt-2 text-[13px] font-extrabold text-ink">{stat.value}</p>
                            <p className="text-[10px] font-medium text-muted">{stat.label}</p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1.15fr_0.85fr]">
                      <div className="rounded-xl border border-line bg-panel p-4">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-ink">Today&apos;s schedule</p>
                          <span className="chip border-violet-500/20 bg-violet-500/10 text-violet-500">3 blocks</span>
                        </div>
                        <div className="mt-3 space-y-2">
                          {[
                            { time: "16:30", title: "Mechanics · Chapter 4", subject: "Physics", color: "#5b9dff" },
                            { time: "17:30", title: "Break & stretch", subject: "15 min", color: "#34d399" },
                            { time: "17:45", title: "Organic reactions", subject: "Chemistry", color: "#fbbf24" },
                            { time: "18:45", title: "Practice quiz", subject: "AI assistant", color: "#8b7cf6" },
                          ].map((row) => (
                            <div key={row.time} className="flex items-center gap-3 rounded-lg border border-line bg-panel-2/60 px-3 py-2">
                              <span className="w-9 shrink-0 text-[10px] font-bold tabular-nums text-muted">{row.time}</span>
                              <span className="h-6 w-1 rounded-full" style={{ backgroundColor: row.color }} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[11px] font-bold text-ink">{row.title}</p>
                                <p className="text-[9px] font-medium text-muted">{row.subject}</p>
                              </div>
                              <CheckCircle2 className="h-3.5 w-3.5 text-muted/50" />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-3">
                        <div className="flex-1 rounded-xl border border-line bg-gradient-to-br from-[#7c6cf6]/15 via-panel to-[#5b9dff]/10 p-4">
                          <div className="flex items-center gap-2">
                            <span className="icon-tile h-7 w-7 rounded-lg bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-white">
                              <Sparkles className="h-3.5 w-3.5" />
                            </span>
                            <p className="text-xs font-bold text-ink">Explain simply</p>
                          </div>
                          <p className="mt-3 text-[11px] font-semibold text-ink">Why does a ball keep rolling?</p>
                          <p className="mt-1.5 text-[11px] leading-5 text-ink-2">
                            Imagine a ball on a perfectly smooth floor. Nothing slows it down, so it keeps moving in the
                            same direction at the same speed…
                          </p>
                          <div className="mt-3 flex gap-1.5">
                            <span className="chip border-line bg-panel/70 text-muted">Step-by-step</span>
                            <span className="chip border-line bg-panel/70 text-muted">Quiz me</span>
                          </div>
                        </div>
                        <div className="rounded-xl border border-line bg-panel p-4">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-ink">Exam countdown</p>
                            <GraduationCap className="h-4 w-4 text-amber-500" />
                          </div>
                          <p className="mt-2 text-2xl font-extrabold tracking-tight text-ink">6 days</p>
                          <p className="text-[10px] font-medium text-muted">Physics · Midterm exam</p>
                          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-chart-track">
                            <div className="h-full w-[64%] rounded-full bg-gradient-to-r from-[#7c6cf6] to-[#5b9dff]" />
                          </div>
                          <p className="mt-1.5 text-[10px] font-medium text-muted">Syllabus coverage · 64%</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto w-full max-w-7xl scroll-mt-10 px-5 py-24 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-3">Everything in one place</p>
            <h2 className="text-3xl font-extrabold tracking-[-0.04em] text-ink sm:text-[42px]">
              Built for the way students <span className="gradient-text">actually study.</span>
            </h2>
            <p className="mt-4 text-[15px] leading-7 text-ink-2">
              No cluttered dashboards or empty features. Every tool connects to the same schedule, subjects and
              progress data.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.titleKey} className="card card-hover group p-6">
                  <span className={`icon-tile h-11 w-11 bg-gradient-to-br ${feature.tone}`}>
                    <Icon className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <h3 className="mt-5 text-base font-bold tracking-tight text-ink">{t(lang, feature.titleKey)}</h3>
                  <p className="mt-2 text-[13px] leading-6 text-ink-2">{t(lang, feature.textKey)}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* AI assistant spotlight */}
        <section id="assistant" className="mx-auto w-full max-w-7xl scroll-mt-10 px-5 py-8 sm:px-8">
          <div className="relative overflow-hidden rounded-[28px] border border-line bg-panel p-6 sm:p-10 lg:p-14">
            <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-[#7c6cf6]/25 blur-[90px] sm:-right-24 sm:-top-24" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[#4f9bff]/20 blur-[90px]" />
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
              <div className="min-w-0">
                <p className="eyebrow mb-3">AI study assistant</p>
                <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.04em] text-ink sm:text-[40px]">
                  Stuck on a topic? <span className="gradient-text">Talk it through.</span>
                </h2>
                <p className="mt-4 max-w-lg text-[15px] leading-7 text-ink-2">
                  Enter a subject, a chapter and what you want to understand. Pick a mode and get a focused response:
                  an explanation, ordered steps, a chapter summary, revision notes or an interactive practice quiz.
                </p>
                <ul className="mt-6 space-y-3">
                  {[
                    "Answers use real AI, streamed from your configured provider",
                    "Save any explanation or summary directly to Notes",
                    "Practice quizzes give instant feedback and explanations",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[13px] font-medium text-ink-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href={primaryHref} className="btn btn-primary btn-lg mt-8">
                  Try the assistant <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="min-w-0 space-y-3">
                {[
                  { mode: "Explain", prompt: "Explain Newton's third law with a simple example.", tag: "Simple language" },
                  { mode: "Summarize", prompt: "Summarize the chapter on cell division.", tag: "Key ideas + definitions" },
                  { mode: "Quiz", prompt: "Create 5 MCQs on trigonometry identities.", tag: "Instant feedback" },
                  { mode: "Revision", prompt: "Make revision notes for organic chemistry reactions.", tag: "Exam-ready notes" },
                ].map((row, index) => (
                  <div
                    key={row.mode}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-panel-2/70 p-3.5 backdrop-blur transition hover:border-line-strong sm:ml-[var(--stagger)]"
                    style={{ "--stagger": `${index * 14}px` } as React.CSSProperties}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-white">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-accent">{row.mode}</p>
                      <p className="truncate text-[12px] font-semibold text-ink">{row.prompt}</p>
                    </div>
                    <span className="chip hidden border-line bg-panel text-muted sm:inline-flex">{row.tag}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mx-auto w-full max-w-7xl scroll-mt-10 px-5 py-24 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-3">{t(lang, "landing.howItWorks")}</p>
            <h2 className="text-3xl font-extrabold tracking-[-0.04em] text-ink sm:text-[42px]">
              {t(lang, "landing.howItWorks.sub")}
            </h2>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.number} className="relative rounded-2xl border border-line bg-panel/60 p-6">
                <span className="text-[38px] font-extrabold leading-none tracking-[-0.05em] text-accent/25">
                  {step.number}
                </span>
                <h3 className="mt-4 text-base font-bold text-ink">{t(lang, step.titleKey)}</h3>
                <p className="mt-2 text-[13px] leading-6 text-ink-2">{t(lang, step.textKey)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto w-full max-w-7xl px-5 pb-24 sm:px-8">
          <div className="relative overflow-hidden rounded-[28px] border border-line bg-gradient-to-br from-[#7c6cf6]/20 via-panel to-[#4f9bff]/15 px-6 py-14 text-center sm:px-10">
            <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-full max-w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#7c6cf6]/25 blur-[90px]" />
            <div className="pointer-events-none absolute bottom-6 right-8 text-accent/30 animate-float">
              <Sparkles className="h-10 w-10" />
            </div>
            <h2 className="relative mx-auto max-w-2xl text-3xl font-extrabold tracking-[-0.04em] text-ink sm:text-[42px]">
              {t(lang, "landing.cta.final")}
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-[15px] leading-7 text-ink-2">
              {t(lang, "landing.cta.finalSub")}
            </p>
            <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href={primaryHref} className="btn btn-primary btn-lg w-full sm:w-auto">
                {primaryLabel} <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link href="/login" className="btn btn-secondary btn-lg w-full sm:w-auto">
                  {t(lang, "common.signIn")}
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 sm:flex-row sm:px-8">
          <Logo />
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <p className="text-xs font-medium text-muted">
              {t(lang, "footer.tagline")} © {new Date().getFullYear()} Pacefern.
            </p>
            <p className="text-xs font-medium text-muted">
              {t(lang, "footer.builtBy")}{" "}
              <span className="font-semibold text-ink">Parth Joshi</span>, {t(lang, "footer.founder")}. {t(lang, "footer.contact")}:{" "}
              <a href="mailto:parthjoshiworks@gmail.com" className="font-semibold text-accent underline underline-offset-2">
                parthjoshiworks@gmail.com
              </a>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-ink-2 sm:justify-end">
            <a href="#features" className="transition hover:text-ink">{t(lang, "landing.nav.features")}</a>
            <Link href="/login" className="transition hover:text-ink">Sign in</Link>
            <Link href="/signup" className="transition hover:text-ink">Get started</Link>
            <Link href="/privacy" className="transition hover:text-ink">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
