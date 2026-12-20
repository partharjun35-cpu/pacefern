"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarPlus,
  CalendarRange,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  Coffee,
  FilePlus2,
  Flame,
  GraduationCap,
  ListChecks,
  Loader2,
  NotebookPen,
  Plus,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import { format, differenceInCalendarDays } from "date-fns";
import { BarChart, ProgressRing, type BarDatum } from "@/components/ui/charts";
import {
  EmptyState,
  ErrorPanel,
  PageHeader,
  PageSkeleton,
  ProgressBar,
  StatCard,
  SubjectPill,
} from "@/components/ui/primitives";
import { useToast } from "@/components/toast-provider";
import { useT } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/client";
import { CHAPTER_STATUS, PRIORITIES, SESSION_TYPES } from "@/lib/constants";
import type { Exam, Profile, ScheduleSession, Subject, Task } from "@/lib/types";
import {
  addDaysKey,
  cn,
  formatDateKey,
  formatDeadline,
  formatDuration,
  formatHours,
  formatTime,
  getErrorMessage,
  isTaskOverdue,
  parseDateKey,
  percent,
  relativeDeadline,
  startOfWeekKey,
  todayKey,
  weekKeys,
} from "@/lib/utils";

interface DashboardData {
  profile: Profile | null;
  todaySessions: ScheduleSession[];
  completedSessions: ScheduleSession[];
  tasks: Task[];
  exams: Exam[];
  subjects: Subject[];
}

const QUICK_ACTIONS = [
  { href: "/assistant", labelKey: "dashboard.askAI", hintKey: "dashboard.quickHint1", icon: Sparkles, tone: "from-[#7c6cf6] to-[#5b8dff]" },
  { href: "/timetable?new=1", labelKey: "dashboard.planTimetable", hintKey: "dashboard.quickHint2", icon: CalendarPlus, tone: "from-sky-500 to-cyan-400" },
  { href: "/tasks?new=1", labelKey: "dashboard.addTask", hintKey: "dashboard.quickHint3", icon: FilePlus2, tone: "from-emerald-500 to-teal-400" },
  { href: "/exams?new=1", labelKey: "dashboard.addExam", hintKey: "dashboard.quickHint4", icon: GraduationCap, tone: "from-amber-500 to-orange-400" },
];

export function DashboardClient() {
  const { toast } = useToast();
  const t = useT();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const today = todayKey();
  const weekStart = startOfWeekKey(today);
  const week = weekKeys(weekStart);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");

      const [profileRes, todayRes, completedRes, tasksRes, examsRes, subjectsRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("schedule_sessions").select("*").eq("user_id", user.id).eq("date", today).order("start_time"),
        supabase
          .from("schedule_sessions")
          .select("*")
          .eq("user_id", user.id)
          .eq("completed", true)
          .neq("session_type", "break"),
        supabase.from("tasks").select("*").eq("user_id", user.id).order("due_date", { ascending: true }),
        supabase.from("exams").select("*").eq("user_id", user.id).order("exam_date", { ascending: true }),
        supabase.from("subjects").select("*").eq("user_id", user.id).order("name", { ascending: true }),
      ]);

      const firstError =
        profileRes.error || todayRes.error || completedRes.error || tasksRes.error || examsRes.error || subjectsRes.error;
      if (firstError) {
        throw new Error(
          `${firstError.message} Make sure the database schema from supabase/schema.sql has been applied.`,
        );
      }

      setData({
        profile: (profileRes.data as Profile | null) ?? null,
        todaySessions: (todayRes.data as ScheduleSession[]) ?? [],
        completedSessions: (completedRes.data as ScheduleSession[]) ?? [],
        tasks: (tasksRes.data as Task[]) ?? [],
        exams: (examsRes.data as Exam[]) ?? [],
        subjects: (subjectsRes.data as Subject[]) ?? [],
      });
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your dashboard."));
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    data?.subjects.forEach((subject) => map.set(subject.id, subject));
    return map;
  }, [data]);

  const stats = useMemo(() => {
    if (!data) return null;
    const dailyGoal = data.profile?.daily_goal_minutes ?? 120;
    const todayMinutes = data.todaySessions
      .filter((session) => session.completed && session.session_type !== "break")
      .reduce((sum, session) => sum + session.duration_minutes, 0);
    const totalMinutes = data.completedSessions.reduce((sum, session) => sum + session.duration_minutes, 0);
    const tasksCompleted = data.tasks.filter((task) => task.completed).length;
    const pendingTasks = data.tasks.filter((task) => !task.completed);
    const overdueTasks = pendingTasks.filter(isTaskOverdue);
    const upcomingExams = data.exams.filter((exam) => exam.exam_date >= today);
    const nextExam = upcomingExams[0] ?? null;
    const nextExamDays = nextExam ? differenceInCalendarDays(parseDateKey(nextExam.exam_date), parseDateKey(today)) : null;
    const completedToday = data.todaySessions.filter((s) => s.completed && s.session_type !== "break").length;
    const studyTodayCount = data.todaySessions.filter((s) => s.session_type !== "break").length;

    return {
      dailyGoal,
      todayMinutes,
      totalMinutes,
      dailyPercent: percent(todayMinutes, dailyGoal),
      tasksCompleted,
      pendingTasks,
      overdueTasks,
      upcomingExams,
      nextExam,
      nextExamDays,
      completedToday,
      studyTodayCount,
      totalTasks: data.tasks.length,
    };
  }, [data, today]);

  const weeklyData: BarDatum[] = useMemo(() => {
    return week.map((key) => {
      const minutes = (data?.completedSessions ?? [])
        .filter((session) => session.date === key)
        .reduce((sum, session) => sum + session.duration_minutes, 0);
      return { label: formatDateKey(key, "EEE"), value: minutes, highlight: key === today };
    });
  }, [data, week, today]);

  async function toggleSession(session: ScheduleSession) {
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

      setData((current) => {
        if (!current) return current;
        const updatedToday = current.todaySessions.map((item) =>
          item.id === session.id ? { ...item, completed: nextCompleted, completed_at: completedAt } : item,
        );
        const updatedCompleted = nextCompleted
          ? [
              ...current.completedSessions.filter((item) => item.id !== session.id),
              { ...session, completed: true, completed_at: completedAt },
            ]
          : current.completedSessions.filter((item) => item.id !== session.id);
        return { ...current, todaySessions: updatedToday, completedSessions: updatedCompleted };
      });
      toast(nextCompleted ? "Session complete. Nice work." : "Session moved back to pending.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not update this session."), "error");
    } finally {
      setTogglingId(null);
    }
  }

  async function completeTask(task: Task) {
    try {
      const supabase = createClient();
      const completedAt = new Date().toISOString();
      const { error: updateError } = await supabase
        .from("tasks")
        .update({ completed: true, completed_at: completedAt })
        .eq("id", task.id);
      if (updateError) throw updateError;
      setData((current) =>
        current
          ? {
              ...current,
              tasks: current.tasks.map((item) =>
                item.id === task.id ? { ...item, completed: true, completed_at: completedAt } : item,
              ),
            }
          : current,
      );
      toast("Task marked as completed.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not update this task."), "error");
    }
  }

  if (loading && !data) return <PageSkeleton />;
  if (error && !data) return <ErrorPanel message={error} onRetry={() => void fetchData()} />;
  if (!data || !stats) return null;

  const firstName = (data.profile?.full_name || "").trim().split(/\s+/)[0] || "";
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t("dashboard.greetingMorning")
      : hour < 17
        ? t("dashboard.greetingAfternoon")
        : t("dashboard.greetingEvening");
  const heading = firstName ? `${greeting}, ${firstName}` : greeting;
  const todayLabel = format(new Date(), "EEEE, MMMM d");
  const upcomingDeadlines = stats.pendingTasks.slice(0, 4);
  const weekMinutes = weeklyData.reduce((sum, day) => sum + day.value, 0);
  const weeklyGoal = data.profile?.weekly_goal_minutes ?? 840;
  const isFresh = data.subjects.length === 0 && data.tasks.length === 0 && data.exams.length === 0;

  return (
    <div>
      <PageHeader
        eyebrow={todayLabel}
        title={heading}
        description={
          isFresh
            ? t("dashboard.welcomeFresh")
            : stats.todayMinutes >= stats.dailyGoal
              ? t("dashboard.goalReached")
              : t("dashboard.planToday")
        }
        actions={
          <>
            <Link href="/assistant" className="btn btn-primary">
              <Sparkles className="h-4 w-4" /> {t("dashboard.askAI")}
            </Link>
            <Link href="/timetable" className="btn btn-secondary">
              <CalendarRange className="h-4 w-4" /> {t("dashboard.planTimetable")}
            </Link>
          </>
        }
      />

      {error && (
        <div className="mb-4 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-[13px] font-medium text-rose-500">
          {error}
        </div>
      )}

      {isFresh && (
        <section className="card animate-enter relative mb-4 overflow-hidden p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-14 h-48 w-48 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="eyebrow mb-2 text-accent">{t("dashboard.setupSpace")}</p>
              <h2 className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                {t("dashboard.setupSteps")}
              </h2>
              <p className="mt-1.5 text-[13px] leading-6 text-ink-2">
                {t("dashboard.setupDesc")}
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 lg:max-w-2xl">
              {[
                { step: "1", title: t("dashboard.step1Title"), text: t("dashboard.step1Text"), href: "/settings", cta: t("dashboard.step1Cta") },
                { step: "2", title: t("dashboard.step2Title"), text: t("dashboard.step2Text"), href: "/tasks?new=1", cta: t("dashboard.step2Cta") },
                { step: "3", title: t("dashboard.step3Title"), text: t("dashboard.step3Text"), href: "/timetable?new=1", cta: t("dashboard.step3Cta") },
              ].map((item) => (
                <Link
                  key={item.step}
                  href={item.href}
                  className="group rounded-xl border border-line bg-panel-2/70 p-3.5 transition hover:border-line-strong hover:bg-panel-3"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-accent-soft text-[11px] font-extrabold text-accent">
                    {item.step}
                  </span>
                  <p className="mt-2 text-[13px] font-bold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted">{item.text}</p>
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-accent">
                    {item.cta} <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4">
        <StatCard
          label={t("dashboard.studiedToday")}
          value={formatDuration(stats.todayMinutes)}
          hint={`${stats.dailyPercent}% ${t("dashboard.ofDailyGoal")}`}
          icon={Timer}
          tone="violet"
        />
        <StatCard
          label={t("dashboard.totalHours")}
          value={formatHours(stats.totalMinutes)}
          hint={`${formatDuration(stats.totalMinutes)} ${t("dashboard.total")}`}
          icon={Flame}
          tone="amber"
        />
        <StatCard
          label={t("dashboard.tasksCompleted")}
          value={stats.tasksCompleted}
          hint={stats.totalTasks > 0 ? `${t("dashboard.ofTotalTasks")} ${stats.totalTasks}` : t("dashboard.noTasksAdded")}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label={t("dashboard.upcomingExams")}
          value={stats.upcomingExams.length}
          hint={
            stats.nextExam
              ? stats.nextExamDays === 0
                ? `${t("dashboard.todayColon")} ${stats.nextExam.title}`
                : `${t("dashboard.nextIn")} ${stats.nextExamDays} ${stats.nextExamDays === 1 ? t("dashboard.day") : t("dashboard.days")}`
              : t("dashboard.nothingScheduled")
          }
          icon={GraduationCap}
          tone="blue"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        {/* Today's plan */}
        <section className="card animate-enter overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("dashboard.todayPlan")}</h2>
              <p className="mt-0.5 text-xs text-muted">{formatDateKey(today, "EEEE, MMM d")}</p>
            </div>
            <Link href="/timetable" className="inline-flex items-center gap-1 text-xs font-bold text-accent transition hover:gap-2">
              {t("dashboard.openTimetable")} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-col gap-5 border-b border-line bg-gradient-to-br from-accent/10 via-transparent to-transparent p-5 sm:flex-row sm:items-center">
            <ProgressRing value={stats.dailyPercent} size={128} className="mx-auto sm:mx-0">
              <span className="text-2xl font-extrabold tracking-tight text-ink">{stats.dailyPercent}%</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">of daily goal</span>
            </ProgressRing>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="eyebrow">{t("dashboard.dailyProgress")}</p>
              <p className="mt-1.5 text-lg font-extrabold tracking-tight text-ink">
                {stats.dailyPercent >= 100
                  ? t("dashboard.goalReachedMsg")
                  : stats.todayMinutes > 0
                    ? `${formatDuration(Math.max(0, stats.dailyGoal - stats.todayMinutes))} ${t("dashboard.minutesLeft")}`
                    : t("dashboard.firstSessionWaiting")}
              </p>
              <p className="mt-1 text-xs leading-5 text-muted">
                {stats.studyTodayCount > 0
                  ? `${stats.completedToday} of ${stats.studyTodayCount} ${t("dashboard.blocksCompleted")}`
                  : t("dashboard.noBlocksScheduled")}
              </p>
              {stats.studyTodayCount === 0 && (
                <Link href="/timetable?new=1" className="btn btn-secondary btn-sm mt-3">
                  <Plus className="h-3.5 w-3.5" /> Schedule a session
                </Link>
              )}
            </div>
          </div>

          {data.todaySessions.length === 0 ? (
            <EmptyState
              icon={CalendarRange}
              title={t("dashboard.nothingPlanned")}
              description={t("dashboard.createSession")}
              action={
                <Link href="/timetable?new=1" className="btn btn-primary btn-sm">
                  <Plus className="h-3.5 w-3.5" /> {t("dashboard.addSession")}
                </Link>
              }
              className="py-10"
            />
          ) : (
            <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
              {data.todaySessions.map((session) => {
                const subject = session.subject_id ? subjectMap.get(session.subject_id) : null;
                const isBreak = session.session_type === "break";
                const isDone = session.completed || isBreak;
                return (
                  <li
                    key={session.id}
                    className={cn(
                      "group flex items-center gap-3.5 px-5 py-3.5 transition-colors sm:gap-4",
                      isBreak ? "bg-emerald-500/[0.035]" : "hover:bg-panel-2/60",
                    )}
                  >
                    <div className="w-[72px] shrink-0">
                      <p className="text-[13px] font-bold tabular-nums text-ink">{formatTime(session.start_time)}</p>
                      <p className="text-[10px] font-medium text-muted">{session.duration_minutes} min</p>
                    </div>
                    <span
                      className="h-9 w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: isBreak ? "#34d399" : subject?.color || "#8b7cf6" }}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "truncate text-[13px] font-bold transition-colors",
                          session.completed ? "text-muted line-through" : "text-ink",
                        )}
                      >
                        {session.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "chip px-2 py-0.5 text-[10px]",
                            SESSION_TYPES[session.session_type].tone,
                          )}
                        >
                          {isBreak && <Coffee className="h-2.5 w-2.5" />}
                          {SESSION_TYPES[session.session_type].label}
                        </span>
                        {subject && <SubjectPill name={subject.name} color={subject.color} className="text-[11px]" />}
                      </div>
                    </div>
                    {!isBreak ? (
                      <button
                        type="button"
                        onClick={() => void toggleSession(session)}
                        disabled={togglingId === session.id}
                        aria-label={session.completed ? `Mark ${session.title} as not completed` : `Mark ${session.title} as completed`}
                        title={session.completed ? "Mark as not completed" : "Mark as completed"}
                        className={cn(
                          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-all",
                          session.completed
                            ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-500"
                            : "border-line bg-panel-2 text-muted hover:border-accent/40 hover:text-accent",
                        )}
                      >
                        {togglingId === session.id ? (
                          <Loader2 className="spinner h-4 w-4" />
                        ) : session.completed ? (
                          <Check className="h-4 w-4" strokeWidth={2.6} />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                    ) : (
                      <Coffee className="h-4 w-4 shrink-0 text-emerald-500/60" />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Upcoming */}
        <div className="flex flex-col gap-4">
          <section className="card animate-enter overflow-hidden" style={{ animationDelay: "70ms" }}>
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("dashboard.upcomingExamsTitle")}</h2>
              <Link href="/exams" className="inline-flex items-center gap-1 text-xs font-bold text-accent transition hover:gap-2">
                View all <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {stats.upcomingExams.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title={t("dashboard.noExams")}
                description={t("dashboard.noExamsDesc")}
                action={
                  <Link href="/exams?new=1" className="btn btn-secondary btn-sm">
                    <Plus className="h-3.5 w-3.5" /> {t("dashboard.addExam")}
                  </Link>
                }
                className="py-8"
              />
            ) : (
              <ul className="divide-y divide-line">
                {stats.upcomingExams.slice(0, 3).map((exam) => {
                  const days = differenceInCalendarDays(parseDateKey(exam.exam_date), parseDateKey(today));
                  const subject = exam.subject_id ? subjectMap.get(exam.subject_id) : null;
                  return (
                    <li key={exam.id} className="flex items-center gap-3.5 px-5 py-3.5">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-panel-2">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-accent">
                          {formatDateKey(exam.exam_date, "MMM")}
                        </span>
                        <span className="text-base font-extrabold leading-none text-ink">{formatDateKey(exam.exam_date, "d")}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-ink">{exam.title}</p>
                        <div className="mt-1 flex items-center gap-2">
                          {subject && <SubjectPill name={subject.name} color={subject.color} className="text-[11px]" />}
                          {!subject && <span className="text-[11px] text-muted">General</span>}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "chip shrink-0",
                          days === 0
                            ? "border-rose-500/25 bg-rose-500/10 text-rose-500"
                            : days <= 3
                              ? "border-amber-500/25 bg-amber-500/10 text-amber-500"
                              : "border-line bg-panel-2 text-ink-2",
                        )}
                      >
                        {days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card animate-enter overflow-hidden" style={{ animationDelay: "120ms" }}>
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight text-ink">{t("dashboard.deadlines")}</h2>
                {stats.overdueTasks.length > 0 && (
                  <span className="chip border-rose-500/25 bg-rose-500/10 text-rose-500">
                    {stats.overdueTasks.length} {t("dashboard.overdue")}
                  </span>
                )}
              </div>
              <Link href="/tasks" className="inline-flex items-center gap-1 text-xs font-bold text-accent transition hover:gap-2">
                View all <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {upcomingDeadlines.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title={t("dashboard.noPendingDeadlines")}
                description={t("dashboard.noPendingDesc")}
                action={
                  <Link href="/tasks?new=1" className="btn btn-secondary btn-sm">
                    <Plus className="h-3.5 w-3.5" /> {t("dashboard.addTask")}
                  </Link>
                }
                className="py-8"
              />
            ) : (
              <ul className="divide-y divide-line">
                {upcomingDeadlines.map((task) => {
                  const overdue = isTaskOverdue(task);
                  const subject = task.subject_id ? subjectMap.get(task.subject_id) : null;
                  return (
                    <li key={task.id} className="flex items-start gap-3 px-5 py-3">
                      <button
                        type="button"
                        onClick={() => void completeTask(task)}
                        aria-label={`Mark ${task.title} as completed`}
                        title="Mark as completed"
                        className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-strong text-transparent transition hover:border-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-500"
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">{task.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className={cn("text-[11px] font-semibold", overdue ? "text-rose-500" : "text-muted")}>
                            {formatDeadline(task.due_date)}
                          </span>
                          <span className="h-1 w-1 rounded-full bg-muted/50" />
                          <span className={cn("text-[11px] font-semibold", overdue ? "text-rose-500" : "text-ink-2")}>
                            {relativeDeadline(task.due_date)}
                          </span>
                          {subject && (
                            <>
                              <span className="h-1 w-1 rounded-full bg-muted/50" />
                              <SubjectPill name={subject.name} color={subject.color} className="text-[11px]" />
                            </>
                          )}
                        </div>
                      </div>
                      <span className={cn("chip shrink-0 px-2 py-0.5 text-[10px]", PRIORITIES[task.priority].tone)}>
                        {PRIORITIES[task.priority].label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        {/* Weekly productivity */}
        <section className="card animate-enter p-5" style={{ animationDelay: "160ms" }}>
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("dashboard.weeklyProductivity")}</h2>
              <p className="mt-0.5 text-xs text-muted">{t("dashboard.completedMinutes")}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="chip border-line bg-panel-2 text-ink-2">
                <TrendingUp className="h-3 w-3 text-accent" />
                {formatDuration(weekMinutes)} {t("dashboard.total")}
              </span>
            </div>
          </div>

          <BarChart
            data={weeklyData}
            goal={stats.dailyGoal}
            formatValue={(value) => (value === 0 ? "0m" : formatDuration(value))}
            ariaLabel="Study minutes for each day of this week"
          />

          <div className="mt-5 rounded-xl border border-line bg-panel-2/60 px-4 py-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-ink-2">
              <span>{t("dashboard.weeklyGoal")}</span>
              <span>
                {formatDuration(weekMinutes)} / {formatDuration(weeklyGoal)}
              </span>
            </div>
            <ProgressBar value={percent(weekMinutes, weeklyGoal)} className="mt-2" />
            <p className="mt-2 text-[11px] text-muted">
              {weekMinutes >= weeklyGoal
                ? t("dashboard.goalReachedConsistency")
                : `${formatDuration(Math.max(0, weeklyGoal - weekMinutes))} ${t("dashboard.minutesToGo")}`}
            </p>
          </div>
        </section>

        {/* Quick actions */}
        <section className="card animate-enter p-5" style={{ animationDelay: "200ms" }}>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("dashboard.quickActions")}</h2>
              <p className="mt-0.5 text-xs text-muted">{t("dashboard.jumpNext")}</p>
            </div>
            <span className="icon-tile h-9 w-9 rounded-xl bg-accent-soft text-accent">
              <Target className="h-4 w-4" />
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex items-center gap-3 rounded-xl border border-line bg-panel-2/60 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel-2"
                >
                  <span className={cn("icon-tile h-9 w-9 rounded-lg bg-gradient-to-br text-white", action.tone)}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-ink">{t(action.labelKey)}</p>
                    <p className="truncate text-[10px] font-medium text-muted">{t(action.hintKey)}</p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-accent" />
                </Link>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-gradient-to-r from-accent/10 to-transparent px-4 py-3">
            <span className="icon-tile h-9 w-9 rounded-lg bg-panel text-accent">
              <NotebookPen className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-ink">{t("dashboard.captureThought")}</p>
              <p className="text-[11px] text-muted">{t("dashboard.saveNotes")}</p>
            </div>
            <Link href="/notes?new=1" className="btn btn-secondary btn-sm shrink-0">
              <Plus className="h-3.5 w-3.5" /> {t("dashboard.note")}
            </Link>
          </div>
        </section>
      </div>

      {data.subjects.length > 0 && (
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-[11px] font-medium text-muted">
          <Clock3 className="h-3.5 w-3.5" />
          {t("dashboard.builtFromData")}
        </p>
      )}
    </div>
  );
}
