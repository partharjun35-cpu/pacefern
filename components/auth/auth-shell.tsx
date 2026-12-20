import Link from "next/link";
import { CalendarRange, GraduationCap, Sparkles } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LanguageSwitcher } from "@/components/ui/language-switcher";
import { getLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";

const POINTS = [
  { icon: Sparkles, title: "An AI tutor that meets you where you are", text: "Simple explanations, step-by-step help and practice quizzes for any chapter." },
  { icon: CalendarRange, title: "A timetable that fits your real life", text: "Turn subjects and chapters into a balanced plan with breaks included." },
  { icon: GraduationCap, title: "Exam prep without the panic", text: "Track syllabus coverage, see countdowns and build revision sessions." },
];

export async function AuthShell({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <div className="flex min-h-screen overflow-x-hidden">
      <aside className="relative hidden w-[46%] max-w-[640px] overflow-hidden border-r border-line bg-sidebar lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-16 h-80 w-80 rounded-full bg-[#7c6cf6]/25 blur-[100px]" />
          <div className="absolute -right-20 bottom-10 h-96 w-96 rounded-full bg-[#4f9bff]/20 blur-[110px]" />
          <div
            className="absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
              backgroundSize: "44px 44px",
              maskImage: "radial-gradient(ellipse at 40% 35%, black 20%, transparent 72%)",
              WebkitMaskImage: "radial-gradient(ellipse at 40% 35%, black 20%, transparent 72%)",
            }}
          />
        </div>

        <div className="relative flex h-full flex-col p-10 xl:p-14">
          <Logo />
          <div className="my-auto py-12">
            <p className="eyebrow mb-4">{t(lang, "auth.shell.eyebrow")}</p>
            <h1 className="max-w-md text-[38px] font-extrabold leading-[1.12] tracking-[-0.04em] text-ink xl:text-[44px]">
              {t(lang, "auth.shell.h1a")} <span className="gradient-text">{t(lang, "auth.shell.h1b")}</span>
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-7 text-ink-2">
              {t(lang, "auth.shell.p")}
            </p>

            <ul className="mt-10 space-y-5">
              {[
                { icon: Sparkles, title: t(lang, "auth.shell.point1.title"), text: t(lang, "auth.shell.point1.text") },
                { icon: CalendarRange, title: t(lang, "auth.shell.point2.title"), text: t(lang, "auth.shell.point2.text") },
                { icon: GraduationCap, title: t(lang, "auth.shell.point3.title"), text: t(lang, "auth.shell.point3.text") },
              ].map((point) => {
                const Icon = point.icon;
                return (
                  <li key={point.title} className="flex gap-3.5">
                    <span className="icon-tile h-9 w-9 rounded-xl border border-line bg-panel/70 text-accent backdrop-blur">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[13px] font-bold text-ink">{point.title}</p>
                      <p className="mt-0.5 max-w-sm text-xs leading-5 text-muted">{point.text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="text-[11px] font-medium text-muted">
            {t(lang, "auth.shell.footer")}
          </p>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between px-5 sm:px-8 lg:justify-end">
          <div className="lg:hidden">
            <Logo />
          </div>
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-5 py-6 text-center text-[11px] text-muted sm:px-8">
          <Link href="/" className="font-semibold transition hover:text-ink">
            {t(lang, "auth.shell.backHome")}
          </Link>
          <Link href="/privacy" className="font-semibold transition hover:text-ink">
            {t(lang, "auth.shell.privacy")}
          </Link>
        </div>
        <p className="pb-6 text-center text-[11px] text-muted">
          Built by <span className="font-semibold text-ink">Parth Joshi</span>, founder ·{" "}
          <a href="mailto:parthjoshiworks@gmail.com" className="font-semibold text-accent underline underline-offset-2">
            parthjoshiworks@gmail.com
          </a>
        </p>
      </main>
    </div>
  );
}

export function SetupNotice() {
  return (
    <div className="animate-enter">
      <p className="eyebrow mb-2">Almost there</p>
      <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink">Connect your Supabase project</h2>
      <p className="mt-2 text-sm leading-6 text-ink-2">
        Studyflow stores accounts and study data in your own Supabase project. Three quick steps turn on
        sign in and the full app.
      </p>

      <ol className="mt-6 space-y-4">
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-[11px] font-extrabold text-accent">
            1
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-ink">Create a Supabase project</p>
            <p className="mt-0.5 text-xs leading-5 text-muted">
              Open the{" "}
              <a
                href="https://supabase.com/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-accent underline underline-offset-2"
              >
                Supabase dashboard
              </a>{" "}
              and create a project.
            </p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-[11px] font-extrabold text-accent">
            2
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-ink">Run the database schema</p>
            <p className="mt-0.5 text-xs leading-5 text-muted">
              Open the SQL Editor, paste the file{" "}
              <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-[11px] text-accent">
                supabase/schema.sql
              </code>{" "}
              from this project and run it.
            </p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-[11px] font-extrabold text-accent">
            3
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-ink">Add your keys to .env.local</p>
            <p className="mt-0.5 text-xs leading-5 text-muted">
              Copy <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-[11px] text-accent">.env.example</code>{" "}
              to <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-[11px] text-accent">.env.local</code>, fill in
              the values below, then restart the dev server.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-line bg-[#0b0d13] p-3.5 font-mono text-[11px] leading-5 text-slate-200">
{`NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
AI_API_KEY=...
AI_MODEL=dola-seed-2-1-turbo-260628`}
            </pre>
          </div>
        </li>
      </ol>

      <p className="mt-6 rounded-xl border border-line bg-panel-2 px-3.5 py-3 text-xs leading-5 text-ink-2">
        Find the URL and anon key in Supabase under <strong className="text-ink">Project Settings → API</strong>.
        The AI key is optional for sign in; the assistant shows a clear message until it is set.
      </p>
    </div>
  );
}
