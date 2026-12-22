# Pacefern

A modern, AI-powered student study planner. Pacefern brings timetables, tasks, exam preparation, notes and progress tracking into one focused workspace, with a real AI study assistant and a Supabase-backed account system.

Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Supabase** (Auth + Postgres + Row Level Security), **Lucide** icons and a BytePlus ModelArk AI integration.

---

## What is included

| Area | What works |
| --- | --- |
| **Authentication** | Email/password sign up, sign in, sign out, email confirmation callback, forgot password and reset password. Protected app routes through Next.js middleware. |
| **Dashboard** | Personalized greeting, today's study plan with completion toggles, daily goal ring, real study totals, task and exam summaries, upcoming deadlines, weekly productivity chart and quick actions. |
| **AI Study Assistant** | Five modes: explain simply, step-by-step, summarize chapter, revision notes and an interactive practice quiz with instant feedback. Save any explanation or summary to Notes. Real AI responses only — no mocked answers. |
| **Smart Timetable** | Auto-plan generator that distributes selected chapters across chosen days, adds breaks, and previews the plan. Week and day views, plus manual add, edit, reschedule, delete and complete. |
| **Task Manager** | Add homework and assignments with subject, deadline and priority. Mark complete, edit, delete, search and filter by status, subject or overdue. |
| **Exam Preparation** | Add exams with date, optional time, notes and syllabus chapters. Track syllabus coverage, see countdowns and build a revision schedule that avoids clashes with existing sessions. |
| **Progress Tracker** | Study minutes for the last 7 or 30 days, current streak, daily average, goal days, subject-wise chapter progress, study consistency heatmap and recently completed chapters. All figures come from your own activity. |
| **Notes** | Create, edit, delete, search and filter notes by subject. Markdown preview, safe rendering and AI summaries saved with a source label. |
| **Settings** | Edit profile, manage subjects and chapters (colors, statuses, add/delete), set daily and weekly goals, switch dark / light / system theme, and store notification preferences. |

The interface has a premium charcoal dark theme, a soft light theme, responsive layouts for desktop, tablet and mobile, loading skeletons, empty states and clear error messages.

---

## Architecture

```
app/
  page.tsx                     Public landing page
  login, signup,               Auth screens (Supabase email + password)
  forgot-password, reset-password
  auth/callback/route.ts       Exchanges confirmation / recovery codes for a session
  api/ai/route.ts              Server-only AI endpoint (auth, validation, rate limit)
  (app)/                       Protected application shell
    dashboard, assistant, timetable, tasks, exams, progress, notes, settings
components/
  app/app-shell.tsx            Sidebar, mobile drawer, top bar, sign out
  auth/                        Auth layout, forms and setup notice
  ui/                          Modal, charts, Markdown renderer, primitives, theme, toasts
lib/
  supabase/                    Browser, server and middleware clients
  ai-server.ts                 Prompt builder, AI provider call, quiz validation
  types.ts, constants.ts, utils.ts, theme.ts
supabase/
  schema.sql                   Tables, triggers, indexes and RLS policies
```

**Request flow**

- The browser uses the Supabase browser client for data operations. Every table has Row Level Security, so a signed-in user can only read and write their own rows.
- Server Components and the AI route use the cookie-based Supabase server client. Middleware refreshes auth tokens and blocks unauthenticated access to app pages.
- The AI API key is read only in `app/api/ai/route.ts`. The route checks the Supabase session, validates the input, limits each user to 20 requests per 5 minutes, calls the provider, validates quiz JSON and returns the result. The key never reaches the browser.
- Charts, statistics and copy counts are computed from real database rows in the browser after fetch. No demo data is seeded.

### Database tables

`profiles`, `subjects`, `chapters`, `tasks`, `exams`, `exam_chapters`, `schedule_sessions`, `notes`.

A trigger on `auth.users` creates a profile for each new account. `exam_chapters` links exams to syllabus chapters and stores per-exam completion. Completed `schedule_sessions` of type `study` or `revision` are the single source of truth for study time; breaks are excluded.

---

## Getting started

### Prerequisites

- Node.js 18.18+ or Bun 1.1+ (this project was verified with Bun 1.4)
- A free [Supabase](https://supabase.com/dashboard) project
- An AI provider key for BytePlus ModelArk (or another OpenAI-compatible chat completions provider)

### 1. Install dependencies

```bash
bun install
# or: npm install
```

### 2. Create the Supabase project and schema

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor**, paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   This creates all tables, indexes, triggers and Row Level Security policies.
3. Open **Project Settings → API** and copy:
   - the **Project URL**
   - the **anon / publishable key**
4. Open **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000`
   - **Redirect URLs**: add `http://localhost:3000/auth/callback`
   - Add your production URL and `https://your-domain.com/auth/callback` when you deploy.
5. **Authentication → Providers → Email** is enabled by default. You can keep email confirmation on (recommended) or turn it off for faster local testing.
   When confirmation is on, the confirmation link sent by Supabase must use the redirect URL above. Supabase's default email template works with the callback route in this project.

### 3. Configure environment variables

Copy the example file and fill in the values:

```bash
cp .env.example .env.local
```

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key

# AI provider (server-side only)
AI_API_KEY=your-byteplus-modelark-api-key
AI_BASE_URL=https://ark.ap-southeast.bytepluses.com/api/v3
AI_MODEL=dola-seed-2-1-turbo-260628
```

| Variable | Where to find it | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | Safe to expose; identifies your project. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | Safe to expose; protected by RLS. |
| `AI_API_KEY` | BytePlus ModelArk → API Key Management | **Secret.** Server-side only. Never prefix it with `NEXT_PUBLIC_`. |
| `AI_BASE_URL` | BytePlus ModelArk docs | Defaults to `https://ark.ap-southeast.bytepluses.com/api/v3`. Change it for another OpenAI-compatible provider. |
| `AI_MODEL` | BytePlus ModelArk model catalog | Defaults to `dola-seed-2-1-turbo-260628`. Activate the model in your BytePlus console first. |

> The AI key is optional for sign in and all non-AI features. Without it the assistant shows a clear setup message and never returns a fake answer. `AI_API_KEY` is read only on the server and `.env.local` is gitignored.

**Using another AI provider:** any OpenAI-compatible endpoint that implements `POST {AI_BASE_URL}/chat/completions` with `Authorization: Bearer <key>` works. Set `AI_BASE_URL` and `AI_MODEL` to that provider's values.

### 4. Run the app

```bash
bun run dev
# or: npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

First-run checklist in the app:

1. Create an account (confirm your email if confirmation is enabled).
2. Go to **Settings** and add your subjects, then add chapters to each subject.
3. Add a task or exam from the **Tasks** / **Exams** pages.
4. Open **Timetable**, choose chapters and study hours, then click **Generate timetable**.
5. Open the **AI Assistant**, enter a subject and chapter, choose a mode and ask a question.
6. Mark sessions complete on the **Dashboard** / **Timetable** and watch **Progress** update.

### Production build

```bash
bun run typecheck
bun run build
bun run start
```

Set the same environment variables in your hosting provider (for example Vercel). Add your production `/auth/callback` URL in Supabase Auth settings.

---

## Deployment (Vercel)

Vercel is the recommended host for this Next.js 15 app. Any Node.js host that can run `next build` + `next start` also works.

**Live deployment:** https://pacefern.vercel.app — production deploys automatically when `master` is pushed, through the Vercel project linked to `partharjun35-cpu/studyflow`.

### 1. Import the repository

1. Push the project to GitHub/GitLab.
2. In [Vercel](https://vercel.com/new), import the repository. Framework preset: **Next.js**. Build command `next build`, output default.
3. Node.js runtime 20.x or newer is recommended (local dev was verified with Bun 1.4; `bun.lock` is present, so Vercel will use Bun if the Bun version is set in Project Settings → General → Build & Development Settings).

### 2. Environment variables (Vercel → Project → Settings → Environment Variables)

| Variable | Value | Scope |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon / publishable key | Production, Preview, Development |
| `NEXT_PUBLIC_APP_URL` | `https://your-domain.com` (no trailing slash) | Production (and your preview domain for Preview) |
| `AI_API_KEY` | BytePlus ModelArk API key | **Secret** — server only, never `NEXT_PUBLIC_` |
| `AI_BASE_URL` | `https://ark.ap-southeast.bytepluses.com/api/v3` | Production, Preview, Development |
| `AI_MODEL` | `dola-seed-2-1-turbo-260628` | Production, Preview, Development |

Do **not** add `SUPABASE_SERVICE_ROLE_KEY` to this project. The app never uses it. Never commit `.env.local`.

### 3. Manual Supabase dashboard settings (do these once)

These cannot be changed from the code and must be set by you in the Supabase dashboard:

1. **SQL Editor** — run the full `supabase/schema.sql`. It creates the tables, RLS policies and the `delete_own_account()` function. If you already ran an older schema, run the whole file again; it is idempotent and adds the new function.
2. **Authentication → URL Configuration**
   - **Site URL**: `https://your-domain.com`
   - **Redirect URLs**: add `https://your-domain.com/auth/callback` and `https://your-domain.com/reset-password` (keep `http://localhost:3000/auth/callback` for local dev).
   - Wildcard preview URLs are optional: `https://*-your-vercel-team.vercel.app/auth/callback`.
3. **Authentication → Providers → Email**: keep Email enabled and **Confirm email** ON. It is ON in this project's dashboard; do not turn it off, or anyone can sign up without verifying their email address.
4. **Authentication → Emails / SMTP**: password reset and confirmation emails use Supabase's built-in email service by default, which has delivery limits. For a real launch, configure **Custom SMTP** (for example Resend, Postmark, SendGrid or Amazon SES) under **Project Settings → Authentication → SMTP Settings**. Until you do, password reset emails may be rate-limited or land in spam.
5. **Authentication → Rate Limits**: review sign-in, sign-up and email rate limits. The AI route has an in-memory limit of 20 requests per 5 minutes per user; on serverless hosts this is per instance, so keep the Supabase limits conservative.
6. **Project Settings → API**: confirm **Leaked password protection** is available/enabled under Auth settings if your plan includes it.
7. **Backups**: open **Database → Backups** and check your project plan's backup/PITR setting, or take a manual backup before launch.

After changing Supabase Auth settings, redeploy or wait a moment; no code change is needed.

### 4. Preview and smoke check

1. `bun run build` and `bun run start` locally, then open `/`, `/login`, `/signup`, `/privacy`, and sign in.
2. On the Vercel preview: check `/login`, `sign in` with a fresh account, confirm the email link returns to `/auth/callback` and lands on `/dashboard`.
3. Request a password reset and confirm the email arrives and opens `/reset-password`.
4. In **Settings → Account**, delete a throwaway test account and confirm you are signed out and can no longer sign in.

---

## Installable apps (PWA, Android, Windows)

The live site at https://pacefern.vercel.app is the single source of content for all three installs. The native apps load the hosted site in an Android WebView / Windows WebView2 shell and need an internet connection. They do not bundle a copy of the site.

### PWA (browser install)

- Open the site in Chrome or Edge and use the browser install option, or the in-app install prompt.
- The service worker (`public/sw.js`) caches only static assets, icons, fonts and `/offline.html`. It never caches pages, API responses, login data or RSC payloads.
- Cache names are versioned. On a new deployment the page shows an update notice; reload to get the new version.
- The service worker is skipped inside the native apps so it cannot serve stale content there.
- Offline, the app shows the branded offline page; signed-in pages do not load until the connection returns.

### Android app

- Shell: Capacitor (`capacitor.config.ts`), app ID `com.pacefern.app`, name `Pacefern`, version `1.0.1` (versionCode `2`).
- Manifest: `/android/app/src/main/AndroidManifest.xml`. Cleartext HTTP is disabled and backups are off.
- Hardware Back uses WebView history and exits only from the first page (`MainActivity.java`).
- Build the native project after any change to `capacitor.config.ts` or icons:

```bash
bun install
bun x cap sync android
cd android
./gradlew.bat assembleRelease
```

The signed APK is written to `android/app/build/outputs/apk/release/app-release.apk`.

- Release signing reads `keystore.properties` from the path in the `PACEFERN_KEYSTORE_PROPERTIES` environment variable, or by default from `~/.pacefern-signing/keystore.properties`. The properties file points to the keystore and holds the alias and passwords. Keep both files out of Git; `.gitignore` excludes `*.keystore`, `*.jks`, `keystore.properties` and `artifacts/`.
- To bump the version, edit `versionName` and increase `versionCode` in `android/app/build.gradle` before you build an update. Android only accepts an update with a higher `versionCode`, signed with the same key.
- Install on a device with `adb install -r <path-to-apk>` or by opening the APK on the phone. The phone must allow install of the signed release APK.
- Verify a build with:

```bash
apksigner verify --print-certs app-release.apk
zipalign -c -v 4 app-release.apk
```

### Android keystore backup

Keep the release keystore safe. Losing it means you can no longer update the app on any device that installed it.

1. Copy the whole signing folder (for example `C:\Users\<you>\.pacefern-signing\`) into an encrypted archive or a password manager attachment.
2. Keep at least two copies in separate places (for example encrypted USB plus cloud storage).
3. Store the keystore password separately from the archive, for example in a password manager.
4. Test the backup by restoring it on another machine and running `keytool -list -v -keystore android-release.keystore -alias pacefern`.
5. Never commit, email or share the keystore or its passwords. Never put them in build logs or CI secrets unless you intend to build signed releases in CI.

### Windows app

- Shell: Tauri 2 (`desktop/`), installer target NSIS, app name `Pacefern`, version `1.0.1`.
- The app loads https://pacefern.vercel.app in WebView2 and shares the normal WebView2 cookie storage, so sign-in persists between launches.
- The installer is built on GitHub Actions (`windows-latest`) by `.github/workflows/build-windows.yml`. The workflow builds the NSIS `.exe`, uploads it as the `PACEFERN-windows-installer` artifact, installs it silently, smoke-tests launch, then runs the end-to-end test (.github/scripts/windows-e2e.mjs) and uploads `PACEFERN-windows-e2e`.
- Trigger the workflow by pushing changes to `desktop/**` or the workflow file, or run it manually from the Actions tab.
- The workflow needs the repository secrets `PACEFERN_TEST_EMAIL` and `PACEFERN_TEST_PASSWORD` for a throwaway test account. Do not use a real user account. Set them in GitHub under Settings → Secrets and variables → Actions, or with `gh secret set`.
- Install the built `.exe` and run Pacefern from the Start menu. The installer is not code-signed yet, so Windows SmartScreen may show a warning. Smart App Control can block unsigned local builds and installers; do not disable Smart App Control to work around it. Use the CI-built artifact from a trusted source or sign the executable with a code-signing certificate for distribution.
- Local Tauri builds need Rust, the MSVC build tools, and the WebView2 runtime. On machines with Smart App Control turned on, local unsigned Tauri builds and launches can be blocked by Windows.

### What the native shells do not do yet

- Email confirmation and password reset links open in the browser. After you confirm or reset in the browser, sign in inside the app. Email deep links back into the app are not implemented.
- Both apps need a live internet connection. Offline use is limited to the PWA offline page in the browser.
- Native tests run against the hosted site with the throwaway test account. Do not run them against production user accounts.

### End-to-end tests and what was checked

- `.github/scripts/android-e2e.mjs` drives the installed Android APK through its WebView DevTools socket. It clears app data, signs in, checks the mobile drawer navigation, runs a real AI request through `/api/ai`, checks the hardware Back button, force-stops and relaunches to check session persistence, signs out, checks that a protected route redirects to the landing page, and checks that the login form is reachable. It needs `PACEFERN_TEST_EMAIL` and `PACEFERN_TEST_PASSWORD` in the environment and an emulator or device with the APK installed. Evidence and `summary.json` go to `artifacts/android-test/`.
- `.github/scripts/windows-e2e.mjs` drives the installed Windows app through WebView2 DevTools. It signs in, checks navigation and a real AI request, closes and relaunches to check session persistence, signs out, checks the protected-route redirect to the landing page, and checks that the login form is reachable. It needs `PACEFERN_EXE`, `PACEFERN_TEST_EMAIL` and `PACEFERN_TEST_PASSWORD`, and the workflow runs it on GitHub Actions. Evidence goes to `artifacts/windows-e2e/`. The app opens a local DevTools port only when the `PACEFERN_CDP_PORT` environment variable is set; normal launches open no debugging port. This is needed because GitHub Actions runners run elevated and WebView2 ignores the usual debug environment variable there.
- Both scripts stop at the first failed check and write the error to `summary.json`.

---

## Account deletion

Settings → **Account** → **Delete my account**. The browser calls `DELETE /api/account`. The route verifies the session with `supabase.auth.getUser()`, then calls the `delete_own_account()` Postgres function. The function only acts on `auth.uid()` and deletes the user's rows from `notes`, `schedule_sessions`, `exam_chapters`, `exams`, `tasks`, `chapters`, `subjects`, `profiles`, then the `auth.users` row. It requires `delete_own_account()` from `supabase/schema.sql` to be installed in the database (run the SQL file again if the UI shows "Account deletion is not set up in the database yet").

No `service_role` key is used anywhere.

---

## Privacy

`/privacy` is the public privacy policy. It describes only what the code actually collects (account email, profile fields, study content, AI prompt inputs) and the real third parties (Supabase for auth/database, the configured AI provider for assistant requests, the hosting provider). There is no analytics or ad tracking in the code.

---

## Feature notes and design decisions

- **Dates are local.** Day keys (`YYYY-MM-DD`) use the browser's local calendar, so "today" matches the student's timezone.
- **Auto-plan generator.** It fills every selected study day with sessions from the start time to the end time, inserts a break between sessions, and cycles through the selected chapters in order. Regenerating replaces earlier auto-generated `study` and `break` sessions in that date range; manual sessions and exam revision plans are preserved.
- **Revision planner.** For an exam more than one day away, it books up to two 45-minute revision sessions per day in free slots between 5:00 PM and 9:00 PM, over the 14 days before the exam (starting no earlier than tomorrow). It skips slots that overlap any existing session, inserts 10-minute breaks between same-day revision sessions, and prioritises syllabus chapters not yet ticked. Regenerating for the same exam replaces only that exam's generated revision sessions.
- **Study time** comes only from completed `study` and `revision` sessions. Un-completing or deleting a session removes its minutes.
- **Quiz mode** asks the model for strict JSON and validates every question, option, answer index and explanation server-side. If the output is invalid, the user gets an error, not invented questions.
- **Notes** are rendered with a small custom Markdown renderer that builds React elements only. No raw HTML is injected.
- **Theme** is stored in `localStorage` for instant switching and in `profiles.theme` when changed in Settings. Dark is the default.
- **Notification preferences** are saved to the profile. This build does not send email or push notifications, so the toggle options configure in-app preferences only.
- **Email address changes** are not included; the sign-in email is read-only in Settings.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Login page shows "Connect your Supabase project" | Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local` and restart the dev server. |
| "Could not load…" with a missing table error | Run `supabase/schema.sql` in the Supabase SQL editor. |
| Sign-up succeeds but no email arrives | Check spam, confirm the Email provider is enabled, and add `/auth/callback` to Supabase Redirect URLs. You can resend from the confirmation screen. |
| "AI assistant is not configured" | Add `AI_API_KEY` to `.env.local` and restart the server. |
| "The AI provider rejected the API key" | Confirm the key is active, has no extra spaces, and has access to the chosen model. |
| "The AI model was not found" | Activate the model in BytePlus ModelArk or set `AI_MODEL` to an enabled model ID. |
| Password reset link opens the login page with an error | The link expired or was opened in a different browser. Request a new link from **Forgot password**. |
| Signed in but redirected to login | Make sure middleware is running and the Supabase URL/key belong to the same project. |

---

## Scripts

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the development server |
| `bun run build` | Create a production build |
| `bun run start` | Serve the production build |
| `bun run typecheck` | Run the TypeScript compiler with no emit |

---

## Audit notes (December 2026)

- **Auth**: middleware guards all app routes; protected server pages also check `getUser()`; email confirmation and password reset use `/auth/callback` with `sanitizeNextPath`; callback redirects only to the host that served the request (or a matching `NEXT_PUBLIC_APP_URL`), and middleware forwards fallback `code` / `token_hash` links to `/auth/callback`.
- **Database**: RLS is enabled on all 8 user tables with owner-only policies. Verified by API test: a second user's insert/update of another owner's row returned 403; unauthenticated requests were blocked.
- **Secrets**: `service_role` is not referenced in `app/`, `components/` or `lib/`. The AI key is read only in `lib/ai-server.ts` on the server.
- **Browser**: no `dangerouslySetInnerHTML` except the inline theme script in `app/layout.tsx`; Markdown notes render React elements only.
- **Dependencies**: `bun audit` reported 2 high + 2 moderate PostCSS advisories via `next`'s pinned postcss 8.4.31. Resolved with a `postcss` override in `package.json` to a fixed version (`bun audit` now reports no vulnerabilities).
- **Headers**: `next.config.ts` sets CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP and HSTS (HSTS applies on HTTPS; it is ignored over plain HTTP in dev).
- **Not verified here**: live AI response (no `AI_API_KEY` configured), real SMTP email delivery (no SMTP configured), and true cross-browser/mobile device testing (layout uses responsive Tailwind classes and was only inspected in code; not viewed on physical devices).

