"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  CircleHelp,
  ClipboardCheck,
  Copy,
  KeyRound,
  Lightbulb,
  ListOrdered,
  Loader2,
  NotebookPen,
  RefreshCw,
  Save,
  Sparkles,
  WandSparkles,
  XCircle,
} from "lucide-react";
import { Markdown } from "@/components/ui/markdown";
import { ErrorBanner, Labeled, PageHeader, SkeletonBlock } from "@/components/ui/primitives";
import { useToast } from "@/components/toast-provider";
import { AI_MODES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import type { AiMode, AiResponseBody, Chapter, QuizQuestion, Subject } from "@/lib/types";
import { cn, getErrorMessage, truncate } from "@/lib/utils";

const MODE_ICONS = {
  explain: Lightbulb,
  steps: ListOrdered,
  summarize: BookOpenCheck,
  revision: NotebookPen,
  quiz: CircleHelp,
} as const;

const MODE_PLACEHOLDERS: Record<AiMode, string> = {
  explain: "Optional: add what confuses you, or paste the exact lines from your book.",
  steps: "Optional: paste the question or describe the method you want to learn.",
  summarize: "Paste the chapter text, your class notes or key points here for a precise summary.",
  revision: "Paste your chapter notes or syllabus points to focus the revision notes.",
  quiz: "Optional: paste the material the quiz should cover, or ask for a number of questions.",
};

const QUICK_STARTERS: { mode: AiMode; subject: string; chapter: string; label: string }[] = [
  { mode: "explain", subject: "Biology", chapter: "Photosynthesis", label: "Explain photosynthesis simply" },
  { mode: "steps", subject: "Mathematics", chapter: "Solving quadratic equations", label: "Steps to solve quadratic equations" },
  { mode: "quiz", subject: "Physics", chapter: "Newton's laws of motion", label: "Quiz me on Newton's laws" },
];

interface AnswerState {
  mode: AiMode;
  subject: string;
  chapter: string;
  content?: string;
  quiz?: QuizQuestion[];
  model?: string;
}

function QuizView({ quiz, onRetry }: { quiz: QuizQuestion[]; onRetry: () => void }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.entries(answers).filter(
    ([index, choice]) => quiz[Number(index)]?.correctIndex === choice,
  ).length;
  const completed = answeredCount === quiz.length;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel-2/70 px-4 py-3">
        <div>
          <p className="text-[13px] font-bold text-ink">
            {completed ? `Quiz complete: ${correctCount} of ${quiz.length} correct` : `${answeredCount} of ${quiz.length} answered`}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {completed
              ? correctCount === quiz.length
                ? "A perfect score. You are ready for this topic."
                : "Review the explanations below, then try another quiz."
              : "Pick one answer per question. You will see feedback straight away."}
          </p>
        </div>
        <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm">
          <RefreshCw className="h-3.5 w-3.5" /> New quiz
        </button>
      </div>

      <ol className="space-y-4">
        {quiz.map((question, qIndex) => {
          const chosen = answers[qIndex];
          const hasAnswer = chosen !== undefined;
          return (
            <li key={qIndex} className="rounded-2xl border border-line bg-panel-2/40 p-4 sm:p-5">
              <div className="flex gap-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-[11px] font-extrabold text-accent">
                  {qIndex + 1}
                </span>
                <p className="pt-0.5 text-[14px] font-bold leading-6 text-ink">{question.question}</p>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {question.options.map((option, oIndex) => {
                  const isCorrect = oIndex === question.correctIndex;
                  const isChosen = chosen === oIndex;
                  return (
                    <button
                      key={oIndex}
                      type="button"
                      disabled={hasAnswer}
                      onClick={() => setAnswers((current) => ({ ...current, [qIndex]: oIndex }))}
                      className={cn(
                        "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-[13px] font-medium leading-5 transition-all duration-200",
                        !hasAnswer && "border-line bg-panel text-ink-2 hover:border-accent/50 hover:bg-accent-soft hover:text-ink",
                        hasAnswer && isCorrect && "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                        hasAnswer && isChosen && !isCorrect && "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400",
                        hasAnswer && !isChosen && !isCorrect && "border-line bg-panel text-muted opacity-70",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[9px] font-extrabold",
                          !hasAnswer && "border-line-strong text-muted",
                          hasAnswer && isCorrect && "border-emerald-500 bg-emerald-500 text-white",
                          hasAnswer && isChosen && !isCorrect && "border-rose-500 bg-rose-500 text-white",
                          hasAnswer && !isChosen && !isCorrect && "border-line text-muted",
                        )}
                      >
                        {hasAnswer && isCorrect ? (
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        ) : hasAnswer && isChosen ? (
                          <XCircle className="h-2.5 w-2.5" />
                        ) : (
                          String.fromCharCode(65 + oIndex)
                        )}
                      </span>
                      <span className="flex-1">{option}</span>
                    </button>
                  );
                })}
              </div>
              {hasAnswer && (
                <div
                  className={cn(
                    "animate-enter mt-3 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12px] leading-5",
                    chosen === question.correctIndex
                      ? "border-emerald-500/25 bg-emerald-500/10 text-ink-2"
                      : "border-rose-500/25 bg-rose-500/10 text-ink-2",
                  )}
                >
                  {chosen === question.correctIndex ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  )}
                  <p>
                    <strong className="font-bold text-ink">
                      {chosen === question.correctIndex
                        ? "Correct. "
                        : `Not quite. The answer is ${String.fromCharCode(65 + question.correctIndex)}. `}
                    </strong>
                    {question.explanation}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function AssistantClient() {
  const { toast } = useToast();
  const [mode, setMode] = useState<AiMode>("explain");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [details, setDetails] = useState("");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [sourcesLoading, setSourcesLoading] = useState(true);
  const [sourcesError, setSourcesError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [answer, setAnswer] = useState<AnswerState | null>(null);
  const [copied, setCopied] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  const activeMode = AI_MODES.find((item) => item.id === mode) ?? AI_MODES[0];
  const ActiveIcon = MODE_ICONS[mode];

  const loadSources = useCallback(async () => {
    setSourcesLoading(true);
    setSourcesError(null);
    try {
      const supabase = createClient();
      const [subjectsRes, chaptersRes] = await Promise.all([
        supabase.from("subjects").select("*").order("name", { ascending: true }),
        supabase.from("chapters").select("*").order("created_at", { ascending: true }),
      ]);
      if (subjectsRes.error || chaptersRes.error) throw subjectsRes.error || chaptersRes.error;
      setSubjects((subjectsRes.data as Subject[]) ?? []);
      setChapters((chaptersRes.data as Chapter[]) ?? []);
    } catch (err) {
      setSourcesError(getErrorMessage(err, "Could not load your subjects and chapters."));
    } finally {
      setSourcesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  useEffect(() => {
    if (!loading) {
      setLoadingStage(0);
      return;
    }
    const timer = window.setInterval(() => setLoadingStage((stage) => (stage + 1) % 3), 2800);
    return () => window.clearInterval(timer);
  }, [loading]);

  const subjectMatches = useMemo(
    () => subjects.some((item) => item.name.toLowerCase() === subject.trim().toLowerCase()),
    [subjects, subject],
  );

  const chapterOptions = useMemo(() => {
    const matched = subjects.find((item) => item.name.toLowerCase() === subject.trim().toLowerCase());
    if (matched) return chapters.filter((item) => item.subject_id === matched.id);
    return chapters;
  }, [chapters, subjects, subject]);

  const quickChapters = useMemo(() => chapterOptions.slice(0, 5), [chapterOptions]);

  function selectMode(next: AiMode) {
    setMode(next);
    setError(null);
  }

  function applyStarter(starter: (typeof QUICK_STARTERS)[number]) {
    setMode(starter.mode);
    setSubject(starter.subject);
    setChapter(starter.chapter);
    setDetails("");
    setError(null);
  }

  async function generate(override?: { mode?: AiMode; subject?: string; chapter?: string }) {
    const useMode = override?.mode ?? mode;
    const useSubject = (override?.subject ?? subject).trim();
    const useChapter = (override?.chapter ?? chapter).trim();

    if (!useSubject) {
      setError({ message: "Enter a subject first, for example Physics or Biology." });
      return;
    }
    if (!useChapter) {
      setError({ message: "Enter a chapter or topic you want to study." });
      return;
    }
    if (details.length > 6000) {
      setError({ message: "Your extra notes are too long. Keep them under 6,000 characters." });
      return;
    }

    setLoading(true);
    setError(null);
    setCopied(false);
    setSavedNoteId(null);
    setAnswer(null);

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: useMode, subject: useSubject, chapter: useChapter, details }),
      });
      let body: (AiResponseBody & { code?: string }) | null = null;
      try {
        body = (await response.json()) as AiResponseBody & { code?: string };
      } catch {
        body = null;
      }
      if (!response.ok || !body) {
        throw Object.assign(new Error(body?.error || "The AI assistant could not answer. Please try again."), {
          code: body?.code,
        });
      }
      if (useMode === "quiz") {
        if (!body.quiz || body.quiz.length === 0) {
          throw Object.assign(new Error("The AI returned an unexpected quiz format. Please try again."), {
            code: "AI_BAD_QUIZ",
          });
        }
        setAnswer({ mode: useMode, subject: useSubject, chapter: useChapter, quiz: body.quiz, model: body.model });
      } else {
        if (!body.content) {
          throw new Error("The AI returned an empty answer. Please try again.");
        }
        setAnswer({ mode: useMode, subject: useSubject, chapter: useChapter, content: body.content, model: body.model });
      }
      window.setTimeout(() => outputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } catch (err) {
      setError({ message: getErrorMessage(err, "The AI assistant could not answer. Please try again."), code: (err as { code?: string }).code });
    } finally {
      setLoading(false);
    }
  }

  async function copyAnswer() {
    if (!answer?.content) return;
    try {
      await navigator.clipboard.writeText(answer.content);
      setCopied(true);
      toast("Answer copied to clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Could not copy. Select the text and copy it manually.", "error");
    }
  }

  async function saveToNotes() {
    if (!answer?.content || answer.mode === "quiz") return;
    setSavingNote(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");

      const matchedSubject = subjects.find(
        (item) => item.name.toLowerCase() === answer.subject.trim().toLowerCase(),
      );
      const matchedChapter = chapters.find(
        (item) =>
          item.subject_id === matchedSubject?.id && item.title.toLowerCase() === answer.chapter.trim().toLowerCase(),
      );
      const modeLabel = AI_MODES.find((item) => item.id === answer.mode)?.short ?? "AI";
      const title = truncate(`${modeLabel}: ${answer.chapter}`, 150);
      const { data, error: insertError } = await supabase
        .from("notes")
        .insert({
          user_id: user.id,
          subject_id: matchedSubject?.id ?? null,
          chapter_id: matchedChapter?.id ?? null,
          title,
          content: answer.content,
          source: "ai",
        })
        .select("id")
        .single();
      if (insertError) throw insertError;
      setSavedNoteId((data as { id: string }).id);
      toast("Saved to your notes.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not save this note."), "error");
    } finally {
      setSavingNote(false);
    }
  }

  const loadingMessages = [
    "Reading your study brief…",
    "Asking the AI and shaping the answer…",
    "Almost there. Adding the finishing touches…",
  ];

  return (
    <div>
      <PageHeader
        eyebrow="AI study assistant"
        title="Understand it your way."
        description="Enter a subject and chapter, choose how you want help, and get a real AI response. Save useful answers to Notes."
      />

      <div className="grid items-start gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
        {/* Brief form */}
        <section className="card animate-enter p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2.5">
            <span className="icon-tile h-9 w-9 rounded-xl bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-white">
              <WandSparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">Study brief</h2>
              <p className="text-[11px] text-muted">Tell the assistant what you need</p>
            </div>
          </div>

          <div className="mt-5">
            <span className="label">How can I help?</span>
            <div className="grid grid-cols-2 gap-2">
              {AI_MODES.map((item) => {
                const Icon = MODE_ICONS[item.id];
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectMode(item.id)}
                    aria-pressed={active}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-all duration-200",
                      item.id === "quiz" ? "col-span-2" : "",
                      active
                        ? "border-accent/50 bg-accent-soft text-ink shadow-[0_0_0_3px_var(--accent-soft)]"
                        : "border-line bg-panel-2 text-ink-2 hover:border-line-strong hover:text-ink",
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", active ? "text-accent" : "text-muted")} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 flex items-start gap-2 rounded-lg bg-panel-2/70 px-3 py-2 text-[11px] leading-5 text-muted">
              <ActiveIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              {activeMode.description}
            </p>
          </div>

          <div className="mt-5 space-y-4">
            <Labeled label="Subject" htmlFor="ai-subject" hint="Pick a saved subject or type a new one.">
              <input
                id="ai-subject"
                list="ai-subject-options"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                className="input"
                placeholder="e.g. Physics"
                maxLength={100}
                autoComplete="off"
              />
              <datalist id="ai-subject-options">
                {subjects.map((item) => (
                  <option key={item.id} value={item.name} />
                ))}
              </datalist>
            </Labeled>

            <Labeled label="Chapter or topic" htmlFor="ai-chapter">
              <input
                id="ai-chapter"
                list="ai-chapter-options"
                value={chapter}
                onChange={(event) => setChapter(event.target.value)}
                className="input"
                placeholder="e.g. Newton's laws of motion"
                maxLength={180}
                autoComplete="off"
              />
              <datalist id="ai-chapter-options">
                {chapterOptions.map((item) => (
                  <option key={item.id} value={item.title} />
                ))}
              </datalist>
            </Labeled>

            {sourcesLoading ? (
              <div className="flex gap-2">
                <SkeletonBlock className="h-6 w-24 rounded-full" />
                <SkeletonBlock className="h-6 w-28 rounded-full" />
              </div>
            ) : quickChapters.length > 0 ? (
              <div className="-mt-1 flex flex-wrap gap-1.5">
                {quickChapters.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      const parent = subjects.find((s) => s.id === item.subject_id);
                      if (parent) setSubject(parent.name);
                      setChapter(item.title);
                    }}
                    className="chip border-line bg-panel-2 text-ink-2 transition hover:border-accent/40 hover:text-accent"
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            ) : null}

            {sourcesError && (
              <p className="text-[11px] leading-5 text-amber-500">
                {sourcesError}{" "}
                <button type="button" onClick={() => void loadSources()} className="font-bold underline underline-offset-2">
                  Retry
                </button>
              </p>
            )}

            <Labeled
              label="Extra notes or chapter text (optional)"
              htmlFor="ai-details"
              hint={`${details.length.toLocaleString()} / 6,000 characters`}
            >
              <textarea
                id="ai-details"
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                className="input min-h-[120px] resize-y leading-6"
                placeholder={MODE_PLACEHOLDERS[mode]}
                maxLength={6000}
              />
            </Labeled>
          </div>

          <button
            type="button"
            onClick={() => void generate()}
            disabled={loading}
            className="btn btn-primary btn-lg mt-5 w-full"
          >
            {loading ? <Loader2 className="spinner h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            {loading ? "Thinking…" : activeMode.label}
          </button>

          <p className="mt-3 text-center text-[11px] leading-5 text-muted">
            AI answers can be wrong. Check important facts with your course material.
          </p>

          {subjectMatches && (
            <p className="mt-2 text-center text-[11px] font-medium text-emerald-500">
              Saved subject linked. Answers can be saved to Notes.
            </p>
          )}
        </section>

        {/* Output */}
        <section ref={outputRef} className="card animate-enter min-h-[560px] overflow-hidden" style={{ animationDelay: "70ms" }}>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="icon-tile h-8 w-8 rounded-lg bg-accent-soft text-accent">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold tracking-tight text-ink">
                  {answer ? `${AI_MODES.find((m) => m.id === answer.mode)?.label} · ${answer.chapter}` : "Assistant response"}
                </h2>
                <p className="truncate text-[11px] text-muted">
                  {answer ? `${answer.subject}${answer.model ? ` · ${answer.model}` : ""}` : "Your answer will appear here"}
                </p>
              </div>
            </div>
            {answer?.content && !loading && (
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => void copyAnswer()} className="btn btn-secondary btn-sm" title="Copy answer">
                  {copied ? <ClipboardCheck className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
                </button>
                {savedNoteId ? (
                  <Link href="/notes" className="btn btn-secondary btn-sm">
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="hidden sm:inline">Open in Notes</span>
                  </Link>
                ) : (
                  <button type="button" onClick={() => void saveToNotes()} disabled={savingNote} className="btn btn-secondary btn-sm">
                    {savingNote ? <Loader2 className="spinner h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                    <span className="hidden sm:inline">{savingNote ? "Saving…" : "Save to Notes"}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6">
            {loading && (
              <div className="animate-fade">
                <div className="mb-6 flex items-center gap-3 rounded-xl border border-accent/20 bg-accent-soft px-4 py-3">
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-white">
                    <Sparkles className="h-4 w-4 animate-pulse" />
                  </span>
                  <div>
                    <p className="text-[13px] font-bold text-ink">{loadingMessages[loadingStage]}</p>
                    <p className="text-[11px] text-muted">
                      {activeMode.label} · {subject.trim()} · {chapter.trim()}
                    </p>
                  </div>
                </div>
                <div className="space-y-3">
                  <SkeletonBlock className="h-5 w-2/5" />
                  <SkeletonBlock className="h-3.5 w-full" />
                  <SkeletonBlock className="h-3.5 w-11/12" />
                  <SkeletonBlock className="h-3.5 w-4/5" />
                  <SkeletonBlock className="mt-6 h-5 w-1/3" />
                  <SkeletonBlock className="h-3.5 w-full" />
                  <SkeletonBlock className="h-3.5 w-10/12" />
                  <SkeletonBlock className="h-3.5 w-3/5" />
                  <SkeletonBlock className="mt-6 h-24 w-full rounded-xl" />
                </div>
              </div>
            )}

            {!loading && error && (
              <div className="animate-enter">
                {error.code === "AI_NOT_CONFIGURED" ? (
                  <div className="mx-auto max-w-xl py-4 text-center">
                    <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-amber-500">
                      <KeyRound className="h-6 w-6" />
                    </div>
                    <h3 className="text-base font-bold text-ink">Connect your AI provider to start</h3>
                    <p className="mx-auto mt-2 max-w-md text-[13px] leading-6 text-ink-2">
                      Studyflow uses a real AI API and never shows pretend answers. Add these server-side variables to{" "}
                      <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-[11px] text-accent">.env.local</code>,
                      then restart the dev server.
                    </p>
                    <pre className="mt-4 overflow-x-auto rounded-xl border border-line bg-[#0b0d13] p-4 text-left font-mono text-[11px] leading-5 text-slate-200">
{`AI_API_KEY=your_api_key
AI_BASE_URL=https://ark.ap-southeast.bytepluses.com/api/v3
AI_MODEL=dola-seed-2-1-turbo-260628`}
                    </pre>
                    <button type="button" onClick={() => void generate()} className="btn btn-secondary btn-sm mt-4">
                      <RefreshCw className="h-3.5 w-3.5" /> Try again
                    </button>
                  </div>
                ) : (
                  <div className="mx-auto max-w-xl">
                    <ErrorBanner message={error.message} />
                    <button type="button" onClick={() => void generate()} className="btn btn-secondary btn-sm">
                      <RefreshCw className="h-3.5 w-3.5" /> Try again
                    </button>
                  </div>
                )}
              </div>
            )}

            {!loading && !error && answer?.quiz && (
              <QuizView quiz={answer.quiz} onRetry={() => void generate()} />
            )}

            {!loading && !error && answer?.content && (
              <div className="animate-enter">
                <Markdown content={answer.content} />
              </div>
            )}

            {!loading && !error && !answer && (
              <div className="flex flex-col items-center justify-center px-2 py-8 text-center sm:py-12">
                <div className="relative mb-5">
                  <div className="absolute inset-0 rounded-3xl bg-accent/30 blur-2xl" />
                  <div className="relative inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-gradient-to-br from-[#7c6cf6]/20 to-[#5b9dff]/10 text-accent">
                    <Sparkles className="h-7 w-7" strokeWidth={1.8} />
                  </div>
                </div>
                <h3 className="text-lg font-extrabold tracking-tight text-ink">Your study partner is ready</h3>
                <p className="mt-2 max-w-md text-[13px] leading-6 text-ink-2">
                  Choose how you want help on the left, then add the subject and chapter. Need inspiration? Try one of
                  these.
                </p>
                <div className="mt-6 grid w-full max-w-lg gap-2.5">
                  {QUICK_STARTERS.map((starter) => {
                    const Icon = MODE_ICONS[starter.mode];
                    return (
                      <button
                        key={starter.label}
                        type="button"
                        onClick={() => applyStarter(starter)}
                        className="group flex items-center gap-3 rounded-xl border border-line bg-panel-2/60 px-4 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-panel-2"
                      >
                        <span className="icon-tile h-8 w-8 rounded-lg bg-panel text-accent">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="flex-1">
                          <span className="block text-[13px] font-bold text-ink">{starter.label}</span>
                          <span className="block text-[11px] text-muted">
                            {starter.subject} · {starter.chapter}
                          </span>
                        </span>
                        <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-accent" />
                      </button>
                    );
                  })}
                </div>
                <p className="mt-5 text-[11px] text-muted">
                  Clicking a starter fills the form. You can edit it before asking.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
