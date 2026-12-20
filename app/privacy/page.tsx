import type { Metadata } from "next";
import Link from "next/link";
import { getLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Studyflow collects, uses and deletes your data.",
};

const LAST_UPDATED = "December 20, 2026";

export default async function PrivacyPage() {
  const lang = await getLang();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="btn btn-secondary btn-sm">
              Back to home
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
        <p className="eyebrow mb-2">Legal</p>
        <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">{t(lang, "privacy.title")}</h1>
        <p className="mt-2 text-sm text-muted">{t(lang, "privacy.lastUpdated")}: {LAST_UPDATED}</p>

        <div className="prose-study mt-8 space-y-8 text-[14px] leading-7 text-ink-2">
          <section>
            <h2 className="text-lg font-bold tracking-tight text-ink">Short version</h2>
            <p className="mt-2">
              Studyflow is a study planner. It stores the account details and study content you enter so the app can work for
              you. It does not sell your data, show ads, or use analytics or tracking services. You can delete your account
              and all of your data at any time from Settings.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold tracking-tight text-ink">What data is collected</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-ink">Account data:</strong> your email address, a hashed password, and your full name
                (if you enter one at sign-up). Authentication is handled by Supabase Auth.
              </li>
              <li>
                <strong className="text-ink">Profile data:</strong> your name, school or college (optional), grade or year
                (optional), daily and weekly study goals, theme preference and notification toggles.
              </li>
              <li>
                <strong className="text-ink">Study content you create:</strong> subjects and chapters, tasks, exams and exam
                chapter ticks, timetable sessions (including dates, start times, durations and completion), and notes.
              </li>
              <li>
                <strong className="text-ink">AI assistant input:</strong> the subject, chapter or topic and any extra notes
                you type into the AI assistant, together with the study mode you choose. The generated answer is returned to
                your browser. Answers are saved only if you choose to save them to Notes.
              </li>
            </ul>
            <p className="mt-2">
              Studyflow does not collect payment information. Notification preferences are stored in your profile; this
              version does not send email or push notifications.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold tracking-tight text-ink">How the data is used</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>To sign you in and keep your session secure.</li>
              <li>To show your dashboard, timetable, tasks, exams, notes and progress.</li>
              <li>To generate the AI assistant answers you request.</li>
              <li>To save your settings and preferences to your account.</li>
            </ul>
            <p className="mt-2">
              Your data is not used for advertising and is not sold or shared with anyone, except the service providers
              listed below that are required to run the app.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold tracking-tight text-ink">Third-party services</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-ink">Supabase</strong> provides authentication and the Postgres database that stores
                your account and study data. Row Level Security is enabled on every table so one user cannot read or change
                another user&apos;s rows.
              </li>
              <li>
                <strong className="text-ink">AI provider:</strong> when you use the AI assistant, your subject, chapter or
                topic and any extra notes are sent from Studyflow&apos;s server to the configured AI provider to generate the
                answer. The provider is configured by the person who runs this Studyflow deployment (by default a BytePlus
                ModelArk OpenAI-compatible endpoint). Do not type sensitive personal information into the AI assistant.
              </li>
              <li>
                <strong className="text-ink">Hosting provider:</strong> the server that hosts Studyflow processes requests
                and may keep standard access logs as part of normal hosting.
              </li>
            </ul>
            <p className="mt-2">
              Studyflow uses no advertising networks, no third-party analytics and no tracking cookies. The only cookies
              used are the session cookies needed to keep you signed in.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold tracking-tight text-ink">Data storage and security</h2>
            <p className="mt-2">
              Data is stored in the Supabase project connected to this deployment. Requests between your browser and the
              app are protected with HTTPS in production. The AI API key is kept on the server and never sent to the
              browser. Only the time-limited AI responses you request pass through the server; your other study data is
              read and written directly between your browser and Supabase under Row Level Security.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold tracking-tight text-ink">Deleting your account and data</h2>
            <p className="mt-2">
              Open <strong className="text-ink">Settings → Delete account</strong> and confirm. This permanently deletes
              your sign-in record and your profile, subjects, chapters, tasks, exams, exam chapter ticks, timetable sessions
              and notes. Deletion is immediate and cannot be undone. You can also contact the operator of this deployment
              at the address shown on the site to request deletion.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold tracking-tight text-ink">Your choices</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>You can edit or delete any study content you created at any time in the app.</li>
              <li>You can change your theme and notification preferences in Settings.</li>
              <li>You can delete your full account and all of your data from Settings.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold tracking-tight text-ink">{t(lang, "privacy.contact")}</h2>
            <p className="mt-2">
              Studyflow is built and operated by{" "}
              <strong className="text-ink">Parth Joshi</strong>, {t(lang, "footer.founder")}. {t(lang, "privacy.contactText")}{" "}
              <a href="mailto:parthjoshiworks@gmail.com" className="font-semibold text-accent underline underline-offset-2">
                parthjoshiworks@gmail.com
              </a>
              .
            </p>
          </section>
        </div>

        <div className="mt-10 border-t border-line pt-6 text-xs text-muted">
          <Link href="/signup" className="font-semibold text-accent underline underline-offset-2">
            Create an account
          </Link>{" "}
          or{" "}
          <Link href="/login" className="font-semibold text-accent underline underline-offset-2">
            sign in
          </Link>
          .
        </div>
      </main>
    </div>
  );
}
