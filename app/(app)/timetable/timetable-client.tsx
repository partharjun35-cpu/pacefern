"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Loader2,
  Pencil,
  Plus,
  Repeat2,
  Sparkles,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import {
  EmptyState,
  ErrorBanner,
  ErrorPanel,
  Labeled,
  PageHeader,
  PageSkeleton,
  SubjectPill,
} from "@/components/ui/primitives";
import { useToast } from "@/components/toast-provider";
import { useT } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/client";
import { CHAPTER_STATUS, SESSION_TYPES, WEEKDAYS } from "@/lib/constants";
import type { Chapter, NewSessionInput, ScheduleSession, SessionType, Subject } from "@/lib/types";
import {
  addDaysKey,
  addMinutesToTime,
  cn,
  formatDateKey,
  formatDuration,
  formatTime,
  getErrorMessage,
  minutesFromTime,
  parseDateKey,
  startOfWeekKey,
  timeFromMinutes,
  todayKey,
  weekKeys,
} from "@/lib/utils";

interface TopicOption {
  key: string;
  subjectId: string;
  chapterId: string | null;
  title: string;
  completed: boolean;
}

interface SessionFormState {
  title: string;
  subject_id: string;
  chapter_id: string;
  date: string;
  start_time: string;
  duration_minutes: number;
  session_type: SessionType;
}

const DURATION_OPTIONS = [25, 30, 45, 60, 90];

function emptyForm(date: string): SessionFormState {
  return {
    title: "",
    subject_id: "",
    chapter_id: "",
    date,
    start_time: "17:00",
    duration_minutes: 45,
    session_type: "study",
  };
}

export function TimetableClient() {
  const { toast } = useToast();
  const t = useT();
  const [sessions, setSessions] = useState<ScheduleSession[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [anchor, setAnchor] = useState(todayKey());
  const [view, setView] = useState<"week" | "day">("week");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Generator state
  const generatorRef = useRef<HTMLDivElement>(null);
  const [startDate, setStartDate] = useState(todayKey());
  const [weeksCount, setWeeksCount] = useState(1);
  const [dayStart, setDayStart] = useState("17:00");
  const [dayEnd, setDayEnd] = useState("20:00");
  const [sessionLength, setSessionLength] = useState(45);
  const [breakLength, setBreakLength] = useState(10);
  const [selectedDays, setSelectedDays] = useState<Set<number>>(new Set([1, 2, 3, 4, 5]));
  const [selectedTopics, setSelectedTopics] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);
  const [generatorError, setGeneratorError] = useState<string | null>(null);
  const [lastPlan, setLastPlan] = useState<string | null>(null);
  const selectionInitialized = useRef(false);

  // Session modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleSession | null>(null);
  const [form, setForm] = useState<SessionFormState>(emptyForm(todayKey()));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [sessionsRes, subjectsRes, chaptersRes] = await Promise.all([
        supabase
          .from("schedule_sessions")
          .select("*")
          .order("date", { ascending: true })
          .order("start_time", { ascending: true })
          .limit(3000),
        supabase.from("subjects").select("*").order("name", { ascending: true }),
        supabase.from("chapters").select("*").order("created_at", { ascending: true }),
      ]);
      const firstError = sessionsRes.error || subjectsRes.error || chaptersRes.error;
      if (firstError) {
        throw new Error(`${firstError.message} Make sure the database schema from supabase/schema.sql has been applied.`);
      }
      setSessions((sessionsRes.data as ScheduleSession[]) ?? []);
      setSubjects((subjectsRes.data as Subject[]) ?? []);
      setChapters((chaptersRes.data as Chapter[]) ?? []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your timetable."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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

  const topicOptions: TopicOption[] = useMemo(() => {
    const options: TopicOption[] = [];
    for (const subject of subjects) {
      const subjectChapters = chapters.filter((chapter) => chapter.subject_id === subject.id);
      if (subjectChapters.length === 0) {
        options.push({
          key: `subject:${subject.id}`,
          subjectId: subject.id,
          chapterId: null,
          title: `General study: ${subject.name}`,
          completed: false,
        });
      } else {
        for (const chapter of subjectChapters) {
          options.push({
            key: `chapter:${chapter.id}`,
            subjectId: subject.id,
            chapterId: chapter.id,
            title: chapter.title,
            completed: chapter.status === "completed",
          });
        }
      }
    }
    return options;
  }, [subjects, chapters]);

  useEffect(() => {
    if (selectionInitialized.current || loading) return;
    if (topicOptions.length > 0 || subjects.length === 0) {
      const unfinished = topicOptions.filter((option) => !option.completed).map((option) => option.key);
      const initial = unfinished.length > 0 ? unfinished : topicOptions.map((option) => option.key);
      setSelectedTopics(new Set(initial));
      selectionInitialized.current = true;
    }
  }, [topicOptions, subjects.length, loading]);

  const weekStart = startOfWeekKey(anchor);
  const week = weekKeys(weekStart);
  const weekEnd = week[6];

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, ScheduleSession[]>();
    for (const session of sessions) {
      const list = map.get(session.date) ?? [];
      list.push(session);
      map.set(session.date, list);
    }
    return map;
  }, [sessions]);

  const weekStats = useMemo(() => {
    const inWeek = sessions.filter((session) => session.date >= weekStart && session.date <= weekEnd);
    const study = inWeek.filter((session) => session.session_type !== "break");
    return {
      total: study.length,
      minutes: study.reduce((sum, session) => sum + session.duration_minutes, 0),
      completedMinutes: study
        .filter((session) => session.completed)
        .reduce((sum, session) => sum + session.duration_minutes, 0),
      completedCount: study.filter((session) => session.completed).length,
    };
  }, [sessions, weekStart, weekEnd]);

  const slotsPerDay = useMemo(() => {
    const start = minutesFromTime(dayStart);
    const end = minutesFromTime(dayEnd);
    const length = sessionLength;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || length <= 0) return [];
    const slots: number[] = [];
    let cursor = start;
    while (cursor + length <= end) {
      slots.push(cursor);
      cursor += length + breakLength;
    }
    return slots;
  }, [dayStart, dayEnd, sessionLength, breakLength]);

  const selectedDayList = useMemo(
    () => WEEKDAYS.filter((day) => selectedDays.has(day.value)),
    [selectedDays],
  );

  const generatedPreview = useMemo(() => {
    const totalSessions = selectedDayList.length * weeksCount * slotsPerDay.length;
    const topics = topicOptions.filter((option) => selectedTopics.has(option.key));
    return { totalSessions, topicCount: topics.length };
  }, [selectedDayList, weeksCount, slotsPerDay, topicOptions, selectedTopics]);

  function movePeriod(direction: -1 | 1) {
    setAnchor((current) => addDaysKey(current, view === "week" ? direction * 7 : direction));
  }

  function openNew(dateOverride?: string) {
    const defaultDate = dateOverride ?? (anchor >= week[0] && anchor <= week[6] ? anchor : week[0]);
    setEditing(null);
    setForm(emptyForm(defaultDate));
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(session: ScheduleSession) {
    setEditing(session);
    setForm({
      title: session.title,
      subject_id: session.subject_id ?? "",
      chapter_id: session.chapter_id ?? "",
      date: session.date,
      start_time: session.start_time,
      duration_minutes: session.duration_minutes,
      session_type: session.session_type,
    });
    setFormError(null);
    setModalOpen(true);
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setEditing(null);
      setForm(emptyForm(todayKey()));
      setModalOpen(true);
    }
  }, []);

  async function handleToggleComplete(session: ScheduleSession) {
    if (session.session_type === "break") return;
    setTogglingId(session.id);
    const nextCompleted = !session.completed;
    const completedAt = nextCompleted ? new Date().toISOString() : null;
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("schedule_sessions")
        .update({ completed: nextCompleted, completed_at: completedAt })
        .eq("id", session.id);
      if (updateError) throw updateError;
      setSessions((current) =>
        current.map((item) =>
          item.id === session.id ? { ...item, completed: nextCompleted, completed_at: completedAt } : item,
        ),
      );
      toast(nextCompleted ? "Session completed. It now counts toward your study time." : "Session marked as pending.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not update this session."), "error");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleSaveSession() {
    setFormError(null);
    const isBreak = form.session_type === "break";
    const title = form.title.trim() || (isBreak ? "Break" : "");
    if (!title) {
      setFormError("Give this session a title, for example “Revise Chapter 4”.");
      return;
    }
    if (title.length > 160) {
      setFormError("Keep the title under 160 characters.");
      return;
    }
    if (!form.date) {
      setFormError("Choose a date for this session.");
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.start_time)) {
      setFormError("Choose a valid start time.");
      return;
    }
    if (!Number.isFinite(form.duration_minutes) || form.duration_minutes < 5 || form.duration_minutes > 480) {
      setFormError("Duration must be between 5 and 480 minutes.");
      return;
    }

    const payload = {
      title,
      subject_id: isBreak ? null : form.subject_id || null,
      chapter_id: isBreak ? null : form.chapter_id || null,
      date: form.date,
      start_time: form.start_time,
      duration_minutes: Number(form.duration_minutes),
      session_type: form.session_type,
    };

    setSaving(true);
    try {
      const supabase = createClient();
      if (editing) {
        const { error: updateError } = await supabase
          .from("schedule_sessions")
          .update(payload)
          .eq("id", editing.id);
        if (updateError) throw updateError;
        toast("Session updated.");
      } else {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
        const { error: insertError } = await supabase
          .from("schedule_sessions")
          .insert({ ...payload, user_id: user.id, generated: false });
        if (insertError) throw insertError;
        toast("Session added to your timetable.");
      }
      setModalOpen(false);
      setAnchor(form.date);
      await loadData(true);
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not save this session."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSession() {
    if (!editing) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase.from("schedule_sessions").delete().eq("id", editing.id);
      if (deleteError) throw deleteError;
      setSessions((current) => current.filter((item) => item.id !== editing.id));
      setConfirmDelete(false);
      setModalOpen(false);
      setEditing(null);
      toast("Session deleted.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete this session."), "error");
    } finally {
      setDeleting(false);
    }
  }

  function toggleDay(value: number) {
    setSelectedDays((current) => {
      const next = new Set(current);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  }

  function toggleTopic(key: string) {
    setSelectedTopics((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function selectAllTopics() {
    setSelectedTopics(new Set(topicOptions.map((option) => option.key)));
  }

  async function handleGenerate() {
    setGeneratorError(null);
    setLastPlan(null);

    if (!startDate) {
      setGeneratorError("Choose a start date for the plan.");
      return;
    }
    if (selectedDays.size === 0) {
      setGeneratorError("Select at least one study day.");
      return;
    }
    const startMin = minutesFromTime(dayStart);
    const endMin = minutesFromTime(dayEnd);
    if (endMin <= startMin) {
      setGeneratorError("Your end time must be after your start time.");
      return;
    }
    if (sessionLength > endMin - startMin) {
      setGeneratorError("Your study window is shorter than one session. Increase the end time or choose a shorter session.");
      return;
    }
    if (slotsPerDay.length === 0) {
      setGeneratorError("No session fits in this time window.");
      return;
    }
    const topics = topicOptions.filter((option) => selectedTopics.has(option.key));
    if (topics.length === 0) {
      setGeneratorError(
        subjects.length === 0
          ? "Add at least one subject in Settings before generating a timetable."
          : "Select at least one chapter or subject to study.",
      );
      return;
    }

    setGenerating(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");

      const endDate = addDaysKey(startDate, weeksCount * 7 - 1);
      const rows: Omit<NewSessionInput, "exam_id" | "generated">[] = [];
      let topicCursor = 0;
      let sessionCount = 0;
      let skippedCount = 0;

      // Keep manual sessions and exam revision plans. They are not deleted by
      // the generator, so generated study slots must not overlap them.
      const busyByDate = new Map<string, { start: number; end: number }[]>();
      for (const session of sessions) {
        if (session.date < startDate || session.date > endDate) continue;
        const isOldGeneratedPlanRow =
          session.generated &&
          session.exam_id === null &&
          (session.session_type === "study" || session.session_type === "break");
        if (isOldGeneratedPlanRow) continue;
        const start = minutesFromTime(session.start_time);
        const list = busyByDate.get(session.date) ?? [];
        list.push({ start, end: start + session.duration_minutes });
        busyByDate.set(session.date, list);
      }
      const isBusy = (dateKey: string, start: number, end: number) =>
        (busyByDate.get(dateKey) ?? []).some((interval) => start < interval.end && interval.start < end);

      for (let offset = 0; offset < weeksCount * 7; offset += 1) {
        const dateKey = addDaysKey(startDate, offset);
        if (!selectedDays.has(parseDateKey(dateKey).getDay())) continue;

        for (let slotIndex = 0; slotIndex < slotsPerDay.length; slotIndex += 1) {
          const startMinutes = slotsPerDay[slotIndex];
          const slotEnd = startMinutes + sessionLength;
          if (isBusy(dateKey, startMinutes, slotEnd)) {
            skippedCount += 1;
            continue;
          }
          const topic = topics[topicCursor % topics.length];
          topicCursor += 1;
          sessionCount += 1;

          rows.push({
            subject_id: topic.subjectId,
            chapter_id: topic.chapterId,
            title: topic.title.slice(0, 160),
            date: dateKey,
            start_time: timeFromMinutes(startMinutes),
            duration_minutes: sessionLength,
            session_type: "study",
          });

          const breakStart = slotEnd;
          const nextSlotIsFree = slotsPerDay
            .slice(slotIndex + 1)
            .some((slot) => !isBusy(dateKey, slot, slot + sessionLength));
          if (nextSlotIsFree && !isBusy(dateKey, breakStart, breakStart + breakLength)) {
            rows.push({
              subject_id: null,
              chapter_id: null,
              title: "Break",
              date: dateKey,
              start_time: timeFromMinutes(breakStart),
              duration_minutes: breakLength,
              session_type: "break",
            });
          }
        }
      }

      if (rows.length === 0) throw new Error("No sessions could be generated with these settings.");

      const { error: deleteError } = await supabase
        .from("schedule_sessions")
        .delete()
        .eq("user_id", user.id)
        .eq("generated", true)
        .is("exam_id", null)
        .in("session_type", ["study", "break"])
        .gte("date", startDate)
        .lte("date", endDate);
      if (deleteError) throw deleteError;

      const payload = rows.map((row) => ({
        ...row,
        user_id: user.id,
        generated: true,
        completed: false,
      }));

      const chunkSize = 400;
      for (let i = 0; i < payload.length; i += chunkSize) {
        const { error: insertError } = await supabase.from("schedule_sessions").insert(payload.slice(i, i + chunkSize));
        if (insertError) throw insertError;
      }

      setAnchor(startDate);
      setView("week");
      await loadData(true);
      const skippedNote =
        skippedCount > 0
          ? ` Skipped ${skippedCount} slot${skippedCount === 1 ? "" : "s"} that overlapped existing sessions.`
          : "";
      setLastPlan(`Planned ${sessionCount} study session${sessionCount === 1 ? "" : "s"} with breaks included.${skippedNote}`);
      toast("Your study timetable is ready.");
    } catch (err) {
      setGeneratorError(getErrorMessage(err, "Could not generate the timetable."));
    } finally {
      setGenerating(false);
    }
  }

  function renderSessionCard(session: ScheduleSession, large = false) {
    const subject = session.subject_id ? subjectMap.get(session.subject_id) : null;
    const chapter = session.chapter_id ? chapterMap.get(session.chapter_id) : null;
    const isBreak = session.session_type === "break";

    return (
      <div
        key={session.id}
        className={cn(
          "group relative rounded-xl border transition-all duration-200",
          isBreak
            ? "border-dashed border-emerald-500/30 bg-emerald-500/[0.05]"
            : session.completed
              ? "border-line bg-panel-2/40"
              : "border-line bg-panel-2/80 hover:border-line-strong hover:bg-panel-2",
        )}
      >
        <button
          type="button"
          onClick={() => openEdit(session)}
          className={cn("w-full text-left", large ? "p-4 pr-12" : "p-3 pr-9")}
          aria-label={`Edit session ${session.title}`}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-bold tabular-nums text-muted">
            <span>{formatTime(session.start_time)}</span>
            <span>–</span>
            <span>{formatTime(addMinutesToTime(session.start_time, session.duration_minutes))}</span>
          </div>
          <p
            className={cn(
              "mt-1.5 font-bold leading-5 text-ink",
              large ? "text-sm" : "text-[12px]",
              session.completed && "text-muted line-through",
              isBreak && "text-emerald-600 dark:text-emerald-400",
            )}
          >
            {session.title}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className={cn("chip px-2 py-0.5 text-[9px]", SESSION_TYPES[session.session_type].tone)}>
              {isBreak && <Coffee className="h-2.5 w-2.5" />}
              {isBreak ? `${session.duration_minutes} min break` : SESSION_TYPES[session.session_type].label}
            </span>
            {!isBreak && subject && (
              <SubjectPill name={subject.name} color={subject.color} className="max-w-full text-[10px]" />
            )}
            {!isBreak && chapter && large && chapter.status !== "not_started" && (
              <span className={cn("chip px-2 py-0.5 text-[9px]", CHAPTER_STATUS[chapter.status].tone)}>
                {CHAPTER_STATUS[chapter.status].label}
              </span>
            )}
          </div>
        </button>
        {!isBreak && (
          <button
            type="button"
            onClick={() => void handleToggleComplete(session)}
            disabled={togglingId === session.id}
            aria-label={session.completed ? "Mark session as pending" : "Mark session as completed"}
            title={session.completed ? "Mark as pending" : "Mark as completed"}
            className={cn(
              "absolute inline-flex items-center justify-center rounded-lg border transition-all",
              large ? "right-3 top-3 h-8 w-8" : "right-2 top-2 h-6 w-6 rounded-md",
              session.completed
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-500"
                : "border-line bg-panel text-muted hover:border-accent/40 hover:text-accent",
            )}
          >
            {togglingId === session.id ? (
              <Loader2 className="spinner h-3.5 w-3.5" />
            ) : session.completed ? (
              <Check className={large ? "h-4 w-4" : "h-3 w-3"} strokeWidth={2.8} />
            ) : (
              <Check className={large ? "h-4 w-4" : "h-3 w-3"} strokeWidth={2.2} />
            )}
          </button>
        )}
        {isBreak && (
          <span className="absolute right-2.5 top-2.5 text-emerald-500/60">
            <Coffee className={large ? "h-4 w-4 text-emerald-500" : "h-3 w-3 text-emerald-500"} />
          </span>
        )}
      </div>
    );
  }

  if (loading && sessions.length === 0 && subjects.length === 0) return <PageSkeleton />;
  if (error && sessions.length === 0 && subjects.length === 0) {
    return <ErrorPanel message={error} onRetry={() => void loadData()} />;
  }

  const daySessions = sessionsByDate.get(anchor) ?? [];
  const weekLabel =
    week[0].slice(0, 7) === week[6].slice(0, 7)
      ? `${formatDateKey(week[0], "MMM d")} – ${formatDateKey(week[6], "d, yyyy")}`
      : `${formatDateKey(week[0], "MMM d")} – ${formatDateKey(week[6], "MMM d, yyyy")}`;
  const periodLabel = view === "week" ? weekLabel : formatDateKey(anchor, "EEEE, MMMM d, yyyy");
  const formChapters = form.subject_id
    ? chapters.filter((chapter) => chapter.subject_id === form.subject_id)
    : [];

  return (
    <div>
      <PageHeader
        eyebrow={t("timetable.eyebrow")}
        title={t("timetable.title")}
        description={t("timetable.description")}
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                generatorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="btn btn-secondary"
            >
              <WandSparkles className="h-4 w-4 text-accent" /> {t("timetable.autoPlan")}
            </button>
            <button type="button" onClick={() => openNew()} className="btn btn-primary">
              <Plus className="h-4 w-4" /> {t("timetable.addSession")}
            </button>
          </>
        }
      />

      {error && <ErrorBanner message={error} />}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Calendar */}
        <section className="card animate-enter overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => movePeriod(-1)} className="icon-btn h-8 w-8 rounded-lg" aria-label="Previous period">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setAnchor(todayKey())} className="btn btn-secondary btn-sm">
                  {t("timetable.today")}
                </button>
                <button type="button" onClick={() => movePeriod(1)} className="icon-btn h-8 w-8 rounded-lg" aria-label="Next period">
                  <ChevronRight className="h-4 w-4" />
                </button>
                <p className="ml-1 text-[13px] font-bold tracking-tight text-ink sm:text-sm">{periodLabel}</p>
              </div>
              <div className="flex rounded-xl border border-line bg-panel-2 p-1">
                {(["week", "day"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setView(option)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-all",
                      view === option ? "bg-panel text-ink shadow-sm" : "text-muted hover:text-ink",
                    )}
                  >
                    {option === "week" ? <CalendarRange className="h-3.5 w-3.5" /> : <CalendarDays className="h-3.5 w-3.5" />}
                    {option === "week" ? t("timetable.week") : t("timetable.day")}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-muted">
              <span>
                <strong className="text-ink">{weekStats.total}</strong> sessions this week
              </span>
              <span>
                <strong className="text-ink">{formatDuration(weekStats.minutes)}</strong> planned
              </span>
              <span>
                <strong className="text-emerald-500">{formatDuration(weekStats.completedMinutes)}</strong> completed
              </span>
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> breaks included
              </span>
            </div>
          </div>

          {view === "week" ? (
            <div className="p-3 sm:p-4">
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7 lg:gap-2">
                {week.map((key) => {
                  const dayDate = parseDateKey(key);
                  const isToday = key === todayKey();
                  const dayItems = sessionsByDate.get(key) ?? [];
                  return (
                    <div
                      key={key}
                      className={cn(
                        "flex min-h-[170px] flex-col rounded-2xl border p-2.5 transition-colors lg:min-h-[330px]",
                        isToday ? "border-accent/30 bg-accent-soft/40" : "border-line bg-panel-2/30",
                      )}
                    >
                      <div className="mb-2.5 flex items-center justify-between px-1">
                        <div>
                          <p className={cn("text-[10px] font-bold uppercase tracking-wider", isToday ? "text-accent" : "text-muted")}>
                            {formatDateKey(key, "EEE")}
                          </p>
                          <p className={cn("text-base font-extrabold leading-tight", isToday ? "text-accent" : "text-ink")}>
                            {formatDateKey(key, "d")}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openNew(key)}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-muted transition hover:bg-panel hover:text-accent"
                          aria-label={`Add session on ${formatDateKey(key, "MMMM d")}`}
                          title="Add session"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {dayItems.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line px-2 py-4 text-center">
                          <span className="text-[10px] font-semibold text-muted/70">{t("timetable.freeDay")}</span>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {dayItems.map((session) => renderSessionCard(session))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 px-1 text-center text-[11px] text-muted lg:hidden">
                Swipe-free layout: each day stacks neatly on smaller screens. Tap a session to edit it.
              </p>
            </div>
          ) : (
            <div className="p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                  <span>{daySessions.length} scheduled item{daySessions.length === 1 ? "" : "s"}</span>
                  {anchor === todayKey() && <span className="chip border-accent/25 bg-accent-soft text-accent">Today</span>}
                </div>
                <button type="button" onClick={() => openNew(anchor)} className="btn btn-secondary btn-sm">
                  <Plus className="h-3.5 w-3.5" /> {t("timetable.addToThisDay")}
                </button>
              </div>
              {daySessions.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title={t("timetable.dayOpen")}
                  description={t("timetable.dayOpenDesc")}
                  action={
                    <button type="button" onClick={() => openNew(anchor)} className="btn btn-primary btn-sm">
                      <Plus className="h-3.5 w-3.5" /> {t("timetable.addSession")}
                    </button>
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {daySessions.map((session) => renderSessionCard(session, true))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Generator */}
        <aside ref={generatorRef} className="card animate-enter scroll-mt-24 overflow-hidden xl:sticky xl:top-24" style={{ animationDelay: "70ms" }}>
          <div className="relative overflow-hidden border-b border-line bg-gradient-to-br from-[#7c6cf6]/15 via-panel to-[#5b9dff]/10 p-5">
            <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-accent/25 blur-2xl" />
            <div className="relative flex items-center gap-2.5">
              <span className="icon-tile h-9 w-9 rounded-xl bg-gradient-to-br from-[#7c6cf6] to-[#5b9dff] text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold tracking-tight text-ink">{t("timetable.autoPlanGenerator")}</h2>
                <p className="text-[11px] text-muted">{t("timetable.autoPlanDesc")}</p>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-5">
            {generatorError && <ErrorBanner message={generatorError} />}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Labeled label="Start date" htmlFor="gen-start-date">
                <input
                  id="gen-start-date"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="input px-3"
                />
              </Labeled>
              <Labeled label="Plan length" htmlFor="gen-weeks">
                <select
                  id="gen-weeks"
                  value={weeksCount}
                  onChange={(event) => setWeeksCount(Number(event.target.value))}
                  className="input px-3"
                >
                  {[1, 2, 3, 4].map((count) => (
                    <option key={count} value={count}>
                      {count} week{count === 1 ? "" : "s"}
                    </option>
                  ))}
                </select>
              </Labeled>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Labeled label="Study from" htmlFor="gen-start-time">
                <input
                  id="gen-start-time"
                  type="time"
                  value={dayStart}
                  onChange={(event) => setDayStart(event.target.value)}
                  className="input px-3"
                />
              </Labeled>
              <Labeled label="Study until" htmlFor="gen-end-time">
                <input
                  id="gen-end-time"
                  type="time"
                  value={dayEnd}
                  onChange={(event) => setDayEnd(event.target.value)}
                  className="input px-3"
                />
              </Labeled>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Labeled label="Session length" htmlFor="gen-session-length">
                <select
                  id="gen-session-length"
                  value={sessionLength}
                  onChange={(event) => setSessionLength(Number(event.target.value))}
                  className="input px-3"
                >
                  {DURATION_OPTIONS.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes} minutes
                    </option>
                  ))}
                </select>
              </Labeled>
              <Labeled label="Break between" htmlFor="gen-break-length">
                <select
                  id="gen-break-length"
                  value={breakLength}
                  onChange={(event) => setBreakLength(Number(event.target.value))}
                  className="input px-3"
                >
                  {[5, 10, 15, 20].map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes} minutes
                    </option>
                  ))}
                </select>
              </Labeled>
            </div>

            <div>
              <span className="label">Study days</span>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((day) => {
                  const active = selectedDays.has(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-lg border py-2 text-[10px] font-bold transition-all",
                        active
                          ? "border-accent/50 bg-accent-soft text-accent"
                          : "border-line bg-panel-2 text-muted hover:border-line-strong hover:text-ink",
                      )}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="label mb-0">Chapters to include</span>
                {topicOptions.length > 0 && (
                  <button
                    type="button"
                    onClick={selectAllTopics}
                    className="text-[11px] font-bold text-accent transition hover:opacity-80"
                  >
                    Select all
                  </button>
                )}
              </div>
              {subjects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-panel-2/50 px-3.5 py-3 text-[12px] leading-5 text-muted">
                  No subjects yet. Add subjects and chapters in Settings, then come back to auto-plan your week.
                </div>
              ) : topicOptions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-panel-2/50 px-3.5 py-3 text-[12px] leading-5 text-muted">
                  Add chapters in Settings to schedule specific topics.
                </div>
              ) : (
                <div className="max-h-[220px] space-y-3 overflow-y-auto rounded-xl border border-line bg-panel-2/40 p-3">
                  {subjects.map((subject) => {
                    const options = topicOptions.filter((option) => option.subjectId === subject.id);
                    if (options.length === 0) return null;
                    return (
                      <div key={subject.id}>
                        <SubjectPill name={subject.name} color={subject.color} className="mb-1.5 text-[11px] font-bold" />
                        <div className="space-y-1">
                          {options.map((option) => {
                            const checked = selectedTopics.has(option.key);
                            return (
                              <label
                                key={option.key}
                                className="flex cursor-pointer items-start gap-2 rounded-lg px-1.5 py-1 text-[12px] leading-5 text-ink-2 transition hover:bg-panel-2"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleTopic(option.key)}
                                  className="mt-1 h-3.5 w-3.5 shrink-0 rounded border-line"
                                />
                                <span className={cn(option.completed && "text-muted")}>
                                  {option.title}
                                  {option.completed && <span className="ml-1 text-[10px] text-muted">(done)</span>}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-line bg-panel-2/60 px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-ink-2">
                <span>Plan preview</span>
                <span className="text-accent">
                  {generatedPreview.totalSessions} session{generatedPreview.totalSessions === 1 ? "" : "s"}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-5 text-muted">
                {slotsPerDay.length} session{slotsPerDay.length === 1 ? "" : "s"} per study day
                {slotsPerDay.length > 1 ? `, ${breakLength}-minute breaks in between` : ""}.{" "}
                {generatedPreview.totalSessions > 0 && generatedPreview.topicCount > 0 && (
                  generatedPreview.topicCount >= generatedPreview.totalSessions
                    ? "Some selected chapters will not fit. Add more days or time to include them all."
                    : "Chapters repeat in order for reinforcement."
                )}
              </p>
            </div>

            <button type="button" onClick={() => void handleGenerate()} disabled={generating} className="btn btn-primary w-full">
              {generating ? <Loader2 className="spinner h-4 w-4" /> : <WandSparkles className="h-4 w-4" />}
              {generating ? t("timetable.buildingPlan") : t("timetable.generateTimetable")}
            </button>

            {lastPlan && (
              <p className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-[12px] font-medium leading-5 text-emerald-600 dark:text-emerald-400">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {lastPlan}
              </p>
            )}

            <p className="flex items-start gap-2 text-[11px] leading-5 text-muted">
              <Repeat2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Generating replaces earlier auto-generated study sessions in this date range. Manual sessions and exam
              revision plans stay untouched.
            </p>
          </div>
        </aside>
      </div>

      {/* Add / edit session modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? t("timetable.editSession") : t("timetable.addStudySession")}
        description={editing ? t("timetable.editSessionDesc") : t("timetable.addSessionDesc")}
        closeDisabled={saving}
        footer={
          <>
            {editing && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
                className="btn btn-danger sm:mr-auto"
              >
                <Trash2 className="h-4 w-4" /> {t("common.delete")}
              </button>
            )}
            <button type="button" onClick={() => setModalOpen(false)} disabled={saving} className="btn btn-secondary">
              {t("common.cancel")}
            </button>
            <button type="button" onClick={() => void handleSaveSession()} disabled={saving} className="btn btn-primary">
              {saving ? <Loader2 className="spinner h-4 w-4" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? t("common.saving") : editing ? t("tasks.saveChanges") : t("timetable.addSession")}
            </button>
          </>
        }
      >
        {formError && <ErrorBanner message={formError} />}
        <div className="space-y-4">
          <div>
            <span className="label">{t("timetable.sessionType")}</span>
            <div className="grid grid-cols-3 gap-2">
              {(["study", "revision", "break"] as SessionType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      session_type: type,
                      title: type === "break" && !current.title.trim() ? "Break" : current.title,
                    }))
                  }
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-bold capitalize transition-all",
                    form.session_type === type
                      ? "border-accent/50 bg-accent-soft text-accent"
                      : "border-line bg-panel-2 text-ink-2 hover:border-line-strong",
                  )}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

                      <Labeled label={t("timetable.sessionTitle")} htmlFor="session-title">
            <input
              id="session-title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              className="input"
              placeholder={form.session_type === "break" ? "Break" : "e.g. Revise Chapter 4 — Chemical bonding"}
              maxLength={160}
            />
          </Labeled>

          {form.session_type !== "break" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Labeled label={t("tasks.subject")} htmlFor="session-subject">
                <select
                  id="session-subject"
                  value={form.subject_id}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, subject_id: event.target.value, chapter_id: "" }))
                  }
                  className="input"
                >
                  <option value="">No subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </Labeled>
              <Labeled label={t("notes.chapter")} htmlFor="session-chapter">
                <select
                  id="session-chapter"
                  value={form.chapter_id}
                  onChange={(event) => setForm((current) => ({ ...current, chapter_id: event.target.value }))}
                  className="input"
                  disabled={!form.subject_id || formChapters.length === 0}
                >
                  <option value="">
                    {!form.subject_id
                      ? "Pick a subject first"
                      : formChapters.length === 0
                        ? "No chapters yet"
                        : "No specific chapter"}
                  </option>
                  {formChapters.map((chapter) => (
                    <option key={chapter.id} value={chapter.id}>
                      {chapter.title}
                    </option>
                  ))}
                </select>
              </Labeled>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Labeled label={t("common.date")} htmlFor="session-date">
              <input
                id="session-date"
                type="date"
                value={form.date}
                onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                className="input px-3"
              />
            </Labeled>
            <Labeled label={t("timetable.startTime")} htmlFor="session-time">
              <input
                id="session-time"
                type="time"
                value={form.start_time}
                onChange={(event) => setForm((current) => ({ ...current, start_time: event.target.value }))}
                className="input px-3"
              />
            </Labeled>
            <Labeled label={t("timetable.minutes")} htmlFor="session-duration">
              <input
                id="session-duration"
                type="number"
                min={5}
                max={480}
                step={5}
                value={form.duration_minutes}
                onChange={(event) =>
                  setForm((current) => ({ ...current, duration_minutes: Number(event.target.value) || 0 }))
                }
                className="input px-3"
              />
            </Labeled>
          </div>

          {form.session_type !== "break" && subjects.length === 0 && (
            <p className="text-[11px] leading-5 text-muted">
              Tip: add subjects and chapters in Settings to group your sessions and track progress.
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDeleteSession}
        title={t("timetable.deleteSession")}
        message={`${editing?.title ?? t("timetable.thisSession")} ${t("timetable.deleteSessionMsg")}`}
        confirmLabel={t("timetable.deleteSession")}
        loading={deleting}
      />
    </div>
  );
}
