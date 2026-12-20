"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { differenceInCalendarDays } from "date-fns";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import {
  EmptyState,
  ErrorBanner,
  ErrorPanel,
  Labeled,
  PageHeader,
  PageSkeleton,
  ProgressBar,
  SubjectPill,
} from "@/components/ui/primitives";
import { useToast } from "@/components/toast-provider";
import { createClient } from "@/lib/supabase/client";
import type { Chapter, Exam, ExamChapter, ScheduleSession, Subject } from "@/lib/types";
import {
  addDaysKey,
  cn,
  formatDateKey,
  formatDuration,
  formatTime,
  getErrorMessage,
  minutesFromTime,
  parseDateKey,
  percent,
  timeFromMinutes,
  todayKey,
} from "@/lib/utils";

interface ExamFormState {
  title: string;
  subject_id: string;
  exam_date: string;
  start_time: string;
  notes: string;
  chapterIds: Set<string>;
}

interface RevisionTopic {
  chapterId: string | null;
  title: string;
}

const REVISION_CANDIDATES = [17 * 60, 18 * 60, 19 * 60, 20 * 60];
const REVISION_LENGTH = 45;
const REVISION_BREAK = 10;
const PLAN_WINDOW_DAYS = 14;

function emptyExamForm(): ExamFormState {
  return {
    title: "",
    subject_id: "",
    exam_date: addDaysKey(todayKey(), 7),
    start_time: "",
    notes: "",
    chapterIds: new Set(),
  };
}

export function ExamsClient() {
  const { toast } = useToast();
  const [exams, setExams] = useState<Exam[]>([]);
  const [examChapters, setExamChapters] = useState<ExamChapter[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [sessions, setSessions] = useState<ScheduleSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [planningId, setPlanningId] = useState<string | null>(null);
  const [planMessages, setPlanMessages] = useState<Record<string, string>>({});

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [form, setForm] = useState<ExamFormState>(emptyExamForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const today = todayKey();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [examsRes, linksRes, subjectsRes, chaptersRes, sessionsRes] = await Promise.all([
        supabase.from("exams").select("*").order("exam_date", { ascending: true }),
        supabase.from("exam_chapters").select("*"),
        supabase.from("subjects").select("*").order("name", { ascending: true }),
        supabase.from("chapters").select("*").order("created_at", { ascending: true }),
        supabase.from("schedule_sessions").select("*").order("date", { ascending: true }).limit(3000),
      ]);
      const firstError = examsRes.error || linksRes.error || subjectsRes.error || chaptersRes.error || sessionsRes.error;
      if (firstError) {
        throw new Error(`${firstError.message} Make sure the database schema from supabase/schema.sql has been applied.`);
      }
      setExams((examsRes.data as Exam[]) ?? []);
      setExamChapters((linksRes.data as ExamChapter[]) ?? []);
      setSubjects((subjectsRes.data as Subject[]) ?? []);
      setChapters((chaptersRes.data as Chapter[]) ?? []);
      setSessions((sessionsRes.data as ScheduleSession[]) ?? []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your exams."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setEditing(null);
      setForm(emptyExamForm());
      setFormError(null);
      setModalOpen(true);
    }
  }, []);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((subject) => map.set(subject.id, subject));
    return map;
  }, [subjects]);

  const chapterMap = useMemo(() => {
    const map = new Map<string, Chapter>();
    chapters.forEach((chapter) => map.set(chapter.id, chapter));
    return map;
  }, [chapters]);

  const linksByExam = useMemo(() => {
    const map = new Map<string, ExamChapter[]>();
    examChapters.forEach((link) => {
      const list = map.get(link.exam_id) ?? [];
      list.push(link);
      map.set(link.exam_id, list);
    });
    return map;
  }, [examChapters]);

  const upcoming = useMemo(
    () => exams.filter((exam) => exam.exam_date >= today).sort((a, b) => a.exam_date.localeCompare(b.exam_date)),
    [exams, today],
  );
  const past = useMemo(
    () => exams.filter((exam) => exam.exam_date < today).sort((a, b) => b.exam_date.localeCompare(a.exam_date)),
    [exams, today],
  );

  const nextExam = upcoming[0] ?? null;
  const nextExamDays = nextExam ? differenceInCalendarDays(parseDateKey(nextExam.exam_date), parseDateKey(today)) : null;

  function openNew() {
    setEditing(null);
    setForm(emptyExamForm());
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(exam: Exam) {
    setEditing(exam);
    const linked = (linksByExam.get(exam.id) ?? []).map((link) => link.chapter_id);
    setForm({
      title: exam.title,
      subject_id: exam.subject_id ?? "",
      exam_date: exam.exam_date,
      start_time: exam.start_time ?? "",
      notes: exam.notes,
      chapterIds: new Set(linked),
    });
    setFormError(null);
    setModalOpen(true);
  }

  function toggleFormChapter(chapterId: string) {
    setForm((current) => {
      const next = new Set(current.chapterIds);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return { ...current, chapterIds: next };
    });
  }

  async function handleSave() {
    setFormError(null);
    const title = form.title.trim();
    if (!title) {
      setFormError("Give this exam a title, for example “Physics Midterm”.");
      return;
    }
    if (title.length > 160) {
      setFormError("Keep the title under 160 characters.");
      return;
    }
    if (!form.exam_date || Number.isNaN(parseDateKey(form.exam_date).getTime())) {
      setFormError("Choose a valid exam date.");
      return;
    }
    if (form.start_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.start_time)) {
      setFormError("Choose a valid start time or leave it empty.");
      return;
    }
    if (form.notes.length > 2000) {
      setFormError("Keep notes under 2,000 characters.");
      return;
    }

    const payload = {
      title,
      subject_id: form.subject_id || null,
      exam_date: form.exam_date,
      start_time: form.start_time || null,
      notes: form.notes.trim(),
    };
    const validChapterIds = form.subject_id
      ? chapters.filter((chapter) => chapter.subject_id === form.subject_id && form.chapterIds.has(chapter.id)).map((c) => c.id)
      : [];

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");

      if (editing) {
        const { error: updateError } = await supabase.from("exams").update(payload).eq("id", editing.id);
        if (updateError) throw updateError;

        const previousLinks = linksByExam.get(editing.id) ?? [];
        const completedMap = new Map(previousLinks.map((link) => [link.chapter_id, link.completed]));
        const { error: deleteLinksError } = await supabase.from("exam_chapters").delete().eq("exam_id", editing.id);
        if (deleteLinksError) throw deleteLinksError;
        if (validChapterIds.length > 0) {
          const { error: insertLinksError } = await supabase.from("exam_chapters").insert(
            validChapterIds.map((chapterId) => ({
              exam_id: editing.id,
              chapter_id: chapterId,
              user_id: user.id,
              completed: completedMap.get(chapterId) ?? false,
            })),
          );
          if (insertLinksError) throw insertLinksError;
        }
        toast("Exam updated.");
      } else {
        const { data: created, error: insertError } = await supabase
          .from("exams")
          .insert({ ...payload, user_id: user.id })
          .select("id")
          .single();
        if (insertError) throw insertError;
        const examId = (created as { id: string }).id;

        if (validChapterIds.length > 0) {
          const { error: linksError } = await supabase.from("exam_chapters").insert(
            validChapterIds.map((chapterId) => ({
              exam_id: examId,
              chapter_id: chapterId,
              user_id: user.id,
              completed: false,
            })),
          );
          if (linksError) {
            await supabase.from("exams").delete().eq("id", examId);
            throw linksError;
          }
        }
        toast("Exam added. You can now track its syllabus and build a revision plan.");
      }

      setModalOpen(false);
      setEditing(null);
      await loadData();
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not save this exam."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase.from("exams").delete().eq("id", editing.id);
      if (deleteError) throw deleteError;
      setExams((current) => current.filter((item) => item.id !== editing.id));
      setExamChapters((current) => current.filter((link) => link.exam_id !== editing.id));
      setSessions((current) => current.filter((session) => session.exam_id !== editing.id));
      setConfirmDelete(false);
      setModalOpen(false);
      setEditing(null);
      toast("Exam deleted.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete this exam."), "error");
    } finally {
      setDeleting(false);
    }
  }

  async function toggleSyllabus(exam: Exam, chapterId: string) {
    const key = `${exam.id}:${chapterId}`;
    setTogglingKey(key);
    const link = (linksByExam.get(exam.id) ?? []).find((item) => item.chapter_id === chapterId);
    if (!link) {
      setTogglingKey(null);
      return;
    }
    const nextCompleted = !link.completed;
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("exam_chapters")
        .update({ completed: nextCompleted })
        .eq("exam_id", exam.id)
        .eq("chapter_id", chapterId);
      if (updateError) throw updateError;
      setExamChapters((current) =>
        current.map((item) =>
          item.exam_id === exam.id && item.chapter_id === chapterId ? { ...item, completed: nextCompleted } : item,
        ),
      );
    } catch (err) {
      toast(getErrorMessage(err, "Could not update syllabus progress."), "error");
    } finally {
      setTogglingKey(null);
    }
  }

  async function buildRevisionPlan(exam: Exam) {
    setPlanningId(exam.id);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");

      const daysUntil = differenceInCalendarDays(parseDateKey(exam.exam_date), parseDateKey(today));
      if (daysUntil <= 1) {
        throw new Error(
          "This exam is today or tomorrow, so there is no full day left for an auto-generated plan. Add a session manually in Timetable.",
        );
      }

      const links = linksByExam.get(exam.id) ?? [];
      const topics: RevisionTopic[] = [];

      for (const link of links) {
        const chapter = chapterMap.get(link.chapter_id);
        if (chapter && !link.completed) topics.push({ chapterId: chapter.id, title: chapter.title });
      }

      if (topics.length === 0 && links.length === 0 && exam.subject_id) {
        chapters
          .filter((chapter) => chapter.subject_id === exam.subject_id && chapter.status !== "completed")
          .forEach((chapter) => topics.push({ chapterId: chapter.id, title: chapter.title }));
      }

      if (topics.length === 0) {
        topics.push({ chapterId: null, title: `Final revision: ${exam.title}` });
      }

      const earliest = addDaysKey(today, 1);
      const windowStart = addDaysKey(exam.exam_date, -PLAN_WINDOW_DAYS);
      let day = windowStart > earliest ? windowStart : earliest;

      const conflicts = sessions.filter((session) => session.exam_id !== exam.id);
      const candidateSlots: { date: string; start: number }[] = [];

      while (day < exam.exam_date) {
        const daySessions = conflicts.filter((session) => session.date === day);
        let slotsForDay = 0;
        for (const start of REVISION_CANDIDATES) {
          if (slotsForDay >= 2) break;
          const end = start + REVISION_LENGTH;
          const overlaps = daySessions.some((session) => {
            const existingStart = minutesFromTime(session.start_time);
            const existingEnd = existingStart + session.duration_minutes;
            return start < existingEnd && end > existingStart;
          });
          if (!overlaps) {
            candidateSlots.push({ date: day, start });
            slotsForDay += 1;
          }
        }
        day = addDaysKey(day, 1);
      }

      if (candidateSlots.length === 0) {
        throw new Error(
          "No free evening slots were found between 5:00 PM and 9:00 PM before this exam. Free some time in Timetable or add a session manually.",
        );
      }

      const targetCount = Math.min(candidateSlots.length, topics.length * 2);
      const chosen = candidateSlots.slice(0, targetCount);
      const rows: {
        title: string;
        date: string;
        start_time: string;
        duration_minutes: number;
        session_type: "revision" | "break";
        subject_id: string | null;
        chapter_id: string | null;
        exam_id: string;
        generated: boolean;
        user_id: string;
      }[] = [];

      let topicCursor = 0;
      const coveredChapterIds = new Set<string>();
      for (let i = 0; i < chosen.length; i += 1) {
        const slot = chosen[i];
        const topic = topics[topicCursor % topics.length];
        topicCursor += 1;
        if (topic.chapterId) coveredChapterIds.add(topic.chapterId);

        rows.push({
          title: `Revision: ${topic.title}`.slice(0, 160),
          date: slot.date,
          start_time: timeFromMinutes(slot.start),
          duration_minutes: REVISION_LENGTH,
          session_type: "revision",
          subject_id: exam.subject_id,
          chapter_id: topic.chapterId,
          exam_id: exam.id,
          generated: true,
          user_id: user.id,
        });

        const next = chosen[i + 1];
        if (next && next.date === slot.date) {
          rows.push({
            title: "Break",
            date: slot.date,
            start_time: timeFromMinutes(slot.start + REVISION_LENGTH),
            duration_minutes: REVISION_BREAK,
            session_type: "break",
            subject_id: null,
            chapter_id: null,
            exam_id: exam.id,
            generated: true,
            user_id: user.id,
          });
        }
      }

      const { error: deleteError } = await supabase
        .from("schedule_sessions")
        .delete()
        .eq("user_id", user.id)
        .eq("generated", true)
        .eq("exam_id", exam.id);
      if (deleteError) throw deleteError;

      const { error: insertError } = await supabase.from("schedule_sessions").insert(rows);
      if (insertError) throw insertError;

      const usedDays = new Set(chosen.map((slot) => slot.date)).size;
      const revisionCount = chosen.length;
      const uncovered = topics.filter((topic) => topic.chapterId && !coveredChapterIds.has(topic.chapterId)).length;
      const message = `Planned ${revisionCount} revision session${revisionCount === 1 ? "" : "s"} across ${usedDays} day${usedDays === 1 ? "" : "s"}, from ${formatDateKey(chosen[0].date, "MMM d")} to ${formatDateKey(chosen[chosen.length - 1].date, "MMM d")}, in your timetable.${
        uncovered > 0 ? ` ${uncovered} chapter${uncovered === 1 ? "" : "s"} did not fit — add more time or regenerate with fewer topics.` : ""
      }`;
      setPlanMessages((current) => ({ ...current, [exam.id]: message }));
      toast("Revision plan added to your timetable.");

      const { data: refreshed, error: refreshError } = await supabase
        .from("schedule_sessions")
        .select("*")
        .order("date", { ascending: true })
        .limit(3000);
      if (!refreshError && refreshed) setSessions(refreshed as ScheduleSession[]);
    } catch (err) {
      toast(getErrorMessage(err, "Could not build the revision plan."), "error");
    } finally {
      setPlanningId(null);
    }
  }

  if (loading && exams.length === 0 && subjects.length === 0) return <PageSkeleton />;
  if (error && exams.length === 0 && subjects.length === 0) {
    return <ErrorPanel message={error} onRetry={() => void loadData()} />;
  }

  const formChapters = form.subject_id ? chapters.filter((chapter) => chapter.subject_id === form.subject_id) : [];

  function renderExamCard(exam: Exam, isPast = false) {
    const subject = exam.subject_id ? subjectMap.get(exam.subject_id) : null;
    const days = differenceInCalendarDays(parseDateKey(exam.exam_date), parseDateKey(today));
    const links = linksByExam.get(exam.id) ?? [];
    const completedCount = links.filter((link) => link.completed).length;
    const syllabusPercent = percent(completedCount, links.length);
    const isPlanning = planningId === exam.id;
    const planMessage = planMessages[exam.id];
    const countdownLabel = isPast
      ? "Completed"
      : days === 0
        ? "Today"
        : days === 1
          ? "Tomorrow"
          : `${days} days`;

    return (
      <article
        key={exam.id}
        className={cn(
          "card card-hover animate-enter flex flex-col overflow-hidden",
          isPast && "opacity-80",
        )}
      >
        <div className="relative overflow-hidden border-b border-line p-5">
          <div
            className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full blur-3xl"
            style={{ backgroundColor: `${subject?.color || "#8b7cf6"}30` }}
          />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {subject ? (
                  <SubjectPill name={subject.name} color={subject.color} className="font-semibold" />
                ) : (
                  <span className="text-[11px] font-semibold text-muted">General exam</span>
                )}
                {!isPast && days <= 3 && (
                  <span
                    className={cn(
                      "chip px-2 py-0.5 text-[10px]",
                      days === 0
                        ? "border-rose-500/25 bg-rose-500/10 text-rose-500"
                        : "border-amber-500/25 bg-amber-500/10 text-amber-500",
                    )}
                  >
                    {days === 0 ? "Exam today" : days === 1 ? "Exam tomorrow" : "Almost here"}
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-lg font-extrabold leading-tight tracking-tight text-ink">{exam.title}</h3>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium text-ink-2">
                <CalendarClock className="h-3.5 w-3.5 text-muted" />
                {formatDateKey(exam.exam_date, "EEEE, MMM d, yyyy")}
                {exam.start_time && (
                  <>
                    <span className="h-1 w-1 rounded-full bg-muted/50" />
                    {formatTime(exam.start_time)}
                  </>
                )}
              </p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button type="button" onClick={() => openEdit(exam)} className="icon-btn h-8 w-8 rounded-lg" aria-label={`Edit ${exam.title}`} title="Edit exam">
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(exam);
                  setConfirmDelete(true);
                }}
                className="icon-btn h-8 w-8 rounded-lg hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-500"
                aria-label={`Delete ${exam.title}`}
                title="Delete exam"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="relative mt-5 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{isPast ? "Exam finished" : "Countdown"}</p>
              <p
                className={cn(
                  "mt-1 font-extrabold leading-none tracking-[-0.04em]",
                  isPast ? "text-2xl text-muted" : days === 0 ? "text-3xl text-rose-500" : "text-3xl text-ink",
                )}
              >
                {isPast ? "Done" : countdownLabel}
              </p>
            </div>
            {exam.notes && (
              <p className="line-clamp-2 max-w-[55%] text-right text-[11px] leading-5 text-muted">{exam.notes}</p>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-2">Syllabus coverage</h4>
            <span className="text-xs font-extrabold tabular-nums text-ink">
              {links.length > 0 ? `${completedCount}/${links.length} · ${syllabusPercent}%` : "No chapters linked"}
            </span>
          </div>
          <ProgressBar value={syllabusPercent} className="mt-2.5" />

          {links.length === 0 ? (
            <div className="mt-4 flex flex-1 flex-col items-start justify-center rounded-xl border border-dashed border-line bg-panel-2/40 px-4 py-5">
              <p className="text-[12px] leading-5 text-muted">
                Link chapters to this exam to track syllabus coverage and build a focused revision plan.
              </p>
              <button type="button" onClick={() => openEdit(exam)} className="btn btn-secondary btn-sm mt-3">
                <ClipboardList className="h-3.5 w-3.5" /> Choose syllabus chapters
              </button>
            </div>
          ) : (
            <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
              {links.map((link) => {
                const chapter = chapterMap.get(link.chapter_id);
                if (!chapter) return null;
                const key = `${exam.id}:${chapter.id}`;
                const busy = togglingKey === key;
                return (
                  <li key={link.chapter_id}>
                    <button
                      type="button"
                      onClick={() => void toggleSyllabus(exam, chapter.id)}
                      disabled={busy}
                      aria-pressed={link.completed}
                      className={cn(
                        "flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[12px] font-semibold leading-5 transition-all",
                        link.completed
                          ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "border-line bg-panel-2/60 text-ink-2 hover:border-accent/40 hover:text-ink",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition",
                          link.completed
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-line-strong bg-panel text-transparent",
                        )}
                      >
                        {busy ? <Loader2 className="spinner h-2.5 w-2.5 text-muted" /> : <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                      </span>
                      <span className="flex-1">{chapter.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {!isPast && (
            <div className="mt-5 border-t border-line pt-4">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] leading-5 text-muted">
                  Creates 45-minute revision blocks at 5–9 PM on free evenings before the exam, with breaks.
                </p>
                <button
                  type="button"
                  onClick={() => void buildRevisionPlan(exam)}
                  disabled={planningId !== null}
                  className="btn btn-primary btn-sm shrink-0"
                >
                  {isPlanning ? <Loader2 className="spinner h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {isPlanning ? "Planning…" : "Build revision plan"}
                </button>
              </div>
              {planMessage && (
                <div className="animate-enter mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-3 text-[12px] leading-5 text-emerald-700 dark:text-emerald-400">
                  <p className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{planMessage}</span>
                  </p>
                  <Link href="/timetable" className="mt-2 inline-flex items-center gap-1 font-bold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400">
                    Open timetable <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Exam preparation"
        title="Walk into every exam ready."
        description="Add exam dates, tick off syllabus chapters as you cover them and generate a revision plan around your exam calendar."
        actions={
          <button type="button" onClick={openNew} className="btn btn-primary">
            <Plus className="h-4 w-4" /> Add exam
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}

      {nextExam && nextExamDays !== null ? (
        <section className="card animate-enter relative mb-4 overflow-hidden p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-white shadow-[0_12px_30px_-12px_rgba(124,108,246,0.9)]">
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                  {formatDateKey(nextExam.exam_date, "MMM")}
                </span>
                <span className="text-2xl font-extrabold leading-none">{formatDateKey(nextExam.exam_date, "d")}</span>
              </div>
              <div className="min-w-0">
                <p className="eyebrow">Next exam</p>
                <h2 className="mt-1 truncate text-lg font-extrabold tracking-tight text-ink">{nextExam.title}</h2>
                <p className="mt-0.5 text-xs font-medium text-muted">
                  {nextExam.subject_id && subjectMap.get(nextExam.subject_id)
                    ? `${subjectMap.get(nextExam.subject_id)?.name} · `
                    : ""}
                  {formatDateKey(nextExam.exam_date, "EEEE, MMM d")}
                  {nextExam.start_time ? ` at ${formatTime(nextExam.start_time)}` : ""}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[34px] font-extrabold leading-none tracking-[-0.04em] text-ink">
                {nextExamDays === 0 ? "Today" : nextExamDays === 1 ? "1 day" : `${nextExamDays} days`}
              </p>
              <p className="mt-1 text-xs font-semibold text-muted">
                {nextExamDays === 0 ? "Good luck. You have prepared for this." : "until your next exam"}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section className="card animate-enter mb-4 flex flex-col items-center justify-between gap-4 p-6 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-4">
            <span className="icon-tile h-12 w-12 rounded-2xl bg-accent-soft text-accent">
              <GraduationCap className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-ink">No upcoming exams yet</h2>
              <p className="mt-1 text-[13px] leading-6 text-ink-2">
                Add your exam dates to see countdowns, track syllabus coverage and plan revision.
              </p>
            </div>
          </div>
          <button type="button" onClick={openNew} className="btn btn-primary shrink-0">
            <CalendarPlus className="h-4 w-4" /> Add your first exam
          </button>
        </section>
      )}

      {upcoming.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">{upcoming.map((exam) => renderExamCard(exam))}</div>
      )}

      {past.length > 0 && (
        <div className="mt-8">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-sm font-bold tracking-tight text-ink">Past exams</h2>
            <span className="chip border-line bg-panel-2 text-muted">{past.length}</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">{past.map((exam) => renderExamCard(exam, true))}</div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? "Edit exam" : "Add an exam"}
        description="Set the date, subject and the chapters that make up the syllabus."
        size="lg"
        closeDisabled={saving}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} disabled={saving} className="btn btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className="btn btn-primary">
              {saving ? <Loader2 className="spinner h-4 w-4" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? "Saving…" : editing ? "Save changes" : "Add exam"}
            </button>
          </>
        }
      >
        {formError && <ErrorBanner message={formError} />}
        <div className="space-y-4">
          <Labeled label="Exam title" htmlFor="exam-title">
            <input
              id="exam-title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              className="input"
              placeholder="e.g. Physics Midterm"
              maxLength={160}
            />
          </Labeled>

          <div className="grid gap-4 sm:grid-cols-3">
            <Labeled label="Subject" htmlFor="exam-subject">
              <select
                id="exam-subject"
                value={form.subject_id}
                onChange={(event) =>
                  setForm((current) => ({ ...current, subject_id: event.target.value, chapterIds: new Set() }))
                }
                className="input"
              >
                <option value="">General / no subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </Labeled>
            <Labeled label="Exam date" htmlFor="exam-date">
              <input
                id="exam-date"
                type="date"
                value={form.exam_date}
                onChange={(event) => setForm((current) => ({ ...current, exam_date: event.target.value }))}
                className="input px-3"
              />
            </Labeled>
            <Labeled label="Start time (optional)" htmlFor="exam-time">
              <input
                id="exam-time"
                type="time"
                value={form.start_time}
                onChange={(event) => setForm((current) => ({ ...current, start_time: event.target.value }))}
                className="input px-3"
              />
            </Labeled>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="label mb-0">Syllabus chapters</span>
              {formChapters.length > 0 && (
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({ ...current, chapterIds: new Set(formChapters.map((chapter) => chapter.id)) }))
                    }
                    className="text-accent transition hover:opacity-80"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((current) => ({ ...current, chapterIds: new Set() }))}
                    className="text-muted transition hover:text-ink"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            {!form.subject_id ? (
              <p className="rounded-xl border border-dashed border-line bg-panel-2/50 px-3.5 py-3 text-[12px] leading-5 text-muted">
                Pick a subject to link its chapters to this exam. You can still save a general exam without chapters.
              </p>
            ) : formChapters.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line bg-panel-2/50 px-3.5 py-3 text-[12px] leading-5 text-muted">
                This subject has no chapters yet. Add chapters in Settings, then edit this exam to select them.
              </p>
            ) : (
              <div className="grid max-h-[210px] gap-1.5 overflow-y-auto rounded-xl border border-line bg-panel-2/40 p-2.5 sm:grid-cols-2">
                {formChapters.map((chapter) => {
                  const checked = form.chapterIds.has(chapter.id);
                  return (
                    <label
                      key={chapter.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-[12px] font-semibold leading-5 transition",
                        checked
                          ? "border-accent/40 bg-accent-soft text-ink"
                          : "border-transparent text-ink-2 hover:bg-panel-2",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFormChapter(chapter.id)}
                        className="mt-1 h-3.5 w-3.5 shrink-0"
                      />
                      <span className="flex-1">{chapter.title}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <Labeled label="Notes (optional)" htmlFor="exam-notes">
            <textarea
              id="exam-notes"
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              className="input min-h-[80px] resize-y leading-6"
              placeholder="Room number, allowed materials, topics to ask your teacher about…"
              maxLength={2000}
            />
          </Labeled>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete this exam?"
        message={`“${editing?.title ?? "This exam"}” and its syllabus checklist will be removed. Any auto-generated revision sessions for this exam are also removed from your timetable.`}
        confirmLabel="Delete exam"
        loading={deleting}
      />
    </div>
  );
}
