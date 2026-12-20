# Studyflow

A modern, AI-powered student study planner. Studyflow brings timetables, tasks, exam preparation, notes and progress tracking into one focused workspace, with a real AI study assistant and a Supabase-backed account system.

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
