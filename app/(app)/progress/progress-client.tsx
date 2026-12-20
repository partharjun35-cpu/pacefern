"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  Flame,
  Plus,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import { BarChart, type BarDatum } from "@/components/ui/charts";
import {
  EmptyState,
  ErrorPanel,
  PageHeader,
  PageSkeleton,
  ProgressBar,
  StatCard,
  SubjectPill,
} from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/components/language-provider";
import { CHAPTER_STATUS } from "@/lib/constants";
import type { Chapter, Profile, ScheduleSession, Subject } from "@/lib/types";
import {
  addDaysKey,
  cn,
  formatDateKey,
  formatDuration,
  formatHours,
  formatTimestamp,
  getErrorMessage,
  percent,
  startOfWeekKey,
  todayKey,
} from "@/lib/utils";

type RangeKey = "week" | "month";

const RANGES: Record<RangeKey, { days: number; label: string; hint: string }> = {
  week: { days: 7, label: "Last 7 days", hint: "Weekly analytics" },
  month: { days: 30, label: "Last 30 days", hint: "Monthly analytics" },
};

const HEATMAP_LEVELS = [
  "bg-chart-track",
  "bg-[#8b7cf6]/25",
  "bg-[#8b7cf6]/50",
  "bg-[#8b7cf6]/75",
  "bg-gradient-to-br from-[#8b7cf6] to-[#5b9dff]",
];

export function ProgressClient() {
  const t = useT();
  const [sessions, setSessions] = useState<ScheduleSession[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("week");

  const today = todayKey();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");

      const [sessionsRes, subjectsRes, chaptersRes, profileRes] = await Promise.all([
        supabase
          .from("schedule_sessions")
          .select("*")
          .eq("completed", true)
          .neq("session_type", "break")
          .order("date", { ascending: true }),
        supabase.from("subjects").select("*").order("name", { ascending: true }),
        supabase.from("chapters").select("*").order("created_at", { ascending: true }),
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      ]);
      const firstError = sessionsRes.error || subjectsRes.error || chaptersRes.error || profileRes.error;
      if (firstError) {
        throw new Error(`${firstError.message} Make sure the database schema from supabase/schema.sql has been applied.`);
      }
      setSessions((sessionsRes.data as ScheduleSession[]) ?? []);
      setSubjects((subjectsRes.data as Subject[]) ?? []);
      setChapters((chaptersRes.data as Chapter[]) ?? []);
      setProfile((profileRes.data as Profile | null) ?? null);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your progress."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const dailyGoal = profile?.daily_goal_minutes ?? 120;
  const weeklyGoal = profile?.weekly_goal_minutes ?? 840;

  const minutesByDate = useMemo(() => {
    const map = new Map<string, number>();
    sessions.forEach((session) => {
      map.set(session.date, (map.get(session.date) ?? 0) + session.duration_minutes);
    });
    return map;
  }, [sessions]);

  const rangeKeys = useMemo(() => {
    const days = RANGES[range].days;
    return Array.from({ length: days }, (_, index) => addDaysKey(today, -(days - 1 - index)));
  }, [range, today]);

  const chartData: BarDatum[] = useMemo(() => {
    return rangeKeys.map((key, index) => {
      const value = minutesByDate.get(key) ?? 0;
      const hideLabel =
        range === "month" && index !== 0 && index !== rangeKeys.length - 1 && index % 5 !== 0;
      return {
        label: formatDateKey(key, "d"),
        tooltip: formatDateKey(key, "EEE, MMM d"),
        value,
        highlight: key === today,
        hideLabel,
      };
    });
  }, [rangeKeys, minutesByDate, range, today]);

  const stats = useMemo(() => {
    const totalMinutes = sessions.reduce((sum, session) => sum + session.duration_minutes, 0);
    const rangeMinutes = rangeKeys.reduce((sum, key) => sum + (minutesByDate.get(key) ?? 0), 0);
    let bestKey = rangeKeys[0];
    let bestMinutes = 0;
    for (const key of rangeKeys) {
      const minutes = minutesByDate.get(key) ?? 0;
      if (minutes > bestMinutes) {
        bestMinutes = minutes;
        bestKey = key;
      }
    }
    const goalDays = rangeKeys.filter((key) => (minutesByDate.get(key) ?? 0) >= dailyGoal).length;
    const activeDays = rangeKeys.filter((key) => (minutesByDate.get(key) ?? 0) > 0).length;
    const sessionsInRange = sessions.filter((session) => rangeKeys.includes(session.date)).length;

    let streak = 0;
    let cursor = today;
    if ((minutesByDate.get(cursor) ?? 0) <= 0) cursor = addDaysKey(today, -1);
    while ((minutesByDate.get(cursor) ?? 0) > 0) {
      streak += 1;
      cursor = addDaysKey(cursor, -1);
    }

    const completedChapters = chapters.filter((chapter) => chapter.status === "completed");
    const inProgressChapters = chapters.filter((chapter) => chapter.status === "in_progress");

    return {
      totalMinutes,
      rangeMinutes,
      bestKey,
      bestMinutes,
      goalDays,
      activeDays,
      sessionsInRange,
      streak,
      completedChapters,
      inProgressChapters,
      average: rangeMinutes / RANGES[range].days,
    };
  }, [sessions, chapters, rangeKeys, minutesByDate, dailyGoal, range, today]);

  const subjectStats = useMemo(() => {
    return subjects.map((subject) => {
      const subjectChapters = chapters.filter((chapter) => chapter.subject_id === subject.id);
      const completed = subjectChapters.filter((chapter) => chapter.status === "completed").length;
      const inProgress = subjectChapters.filter((chapter) => chapter.status === "in_progress").length;
      const minutes = sessions
        .filter((session) => session.subject_id === subject.id && rangeKeys.includes(session.date))
        .reduce((sum, session) => sum + session.duration_minutes, 0);
      return {
        subject,
        total: subjectChapters.length,
        completed,
        inProgress,
        percent: percent(completed, subjectChapters.length),
        minutes,
      };
    });
  }, [subjects, chapters, sessions, rangeKeys]);

  const unassignedMinutes = useMemo(
    () =>
      sessions
        .filter((session) => !session.subject_id && rangeKeys.includes(session.date))
        .reduce((sum, session) => sum + session.duration_minutes, 0),
    [sessions, rangeKeys],
  );

  const heatmap = useMemo(() => {
    const firstDay = addDaysKey(startOfWeekKey(today), -28);
    return Array.from({ length: 35 }, (_, index) => {
      const key = addDaysKey(firstDay, index);
      const minutes = minutesByDate.get(key) ?? 0;
      const future = key > today;
      const level = future || minutes <= 0 ? 0 : minutes < 30 ? 1 : minutes < 60 ? 2 : minutes < 90 ? 3 : 4;
      return { key, minutes, future, level };
    });
  }, [minutesByDate, today]);

  const recentCompleted = useMemo(
    () =>
      [...stats.completedChapters]
        .sort((a, b) => (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at))
        .slice(0, 5),
    [stats.completedChapters],
  );

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((subject) => map.set(subject.id, subject));
    return map;
  }, [subjects]);

  if (loading && sessions.length === 0 && subjects.length === 0 && chapters.length === 0) return <PageSkeleton />;
  if (error && sessions.length === 0 && subjects.length === 0) {
    return <ErrorPanel message={error} onRetry={() => void loadData()} />;
  }

  return (
    <div>
      <PageHeader
        eyebrow={t("progress.eyebrow")}
        title={t("progress.title")}
        description={t("progress.description")}
        actions={
          <Link href="/timetable" className="btn btn-primary">
            <Plus className="h-4 w-4" /> {t("progress.planSession")}
          </Link>
        }
      />

      {error && (
        <div className="mb-4 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-[13px] font-medium text-rose-500">
          {error}
        </div>
      )}

      <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label={t("progress.totalStudyTime")}
          value={`${formatHours(stats.totalMinutes)}h`}
          hint={`${formatDuration(stats.totalMinutes)} across ${sessions.length} completed session${sessions.length === 1 ? "" : "s"}`}
          icon={Timer}
          tone="violet"
        />
        <StatCard
          label={t("progress.completedChapters")}
          value={`${stats.completedChapters.length}/${chapters.length}`}
          hint={
            chapters.length > 0
              ? `${stats.inProgressChapters.length} in progress · ${percent(stats.completedChapters.length, chapters.length)}% complete`
              : "Add chapters to start tracking"
          }
          icon={BookOpenCheck}
          tone="emerald"
        />
        <StatCard
          label={t("progress.currentStreak")}
          value={`${stats.streak} day${stats.streak === 1 ? "" : "s"}`}
          hint={stats.streak > 0 ? "Keep it alive with a session today" : "Complete a session today to start"}
          icon={Flame}
          tone="amber"
        />
        <StatCard
          label={t("progress.dailyAverage")}
          value={formatDuration(Math.round(stats.average))}
          hint={`${RANGES[range].label} · goal ${formatDuration(dailyGoal)}/day`}
          icon={TrendingUp}
          tone="blue"
        />
      </div>

      {sessions.length === 0 && (
        <div className="card animate-enter mt-4 flex flex-col items-center justify-between gap-3 border-dashed p-5 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <span className="icon-tile h-10 w-10 rounded-xl bg-accent-soft text-accent">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[13px] font-bold text-ink">{t("progress.chartsReady")}</p>
              <p className="mt-0.5 text-[12px] leading-5 text-muted">
                {t("progress.completeSessionHint")}
              </p>
            </div>
          </div>
          <Link href="/timetable" className="btn btn-secondary btn-sm shrink-0">
            {t("dashboard.openTimetable")} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        {/* Study time chart */}
        <section className="card animate-enter p-5">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("progress.studyTime")}</h2>
              <p className="mt-0.5 text-xs text-muted">{RANGES[range].hint} · completed minutes per day</p>
            </div>
            <div className="flex rounded-xl border border-line bg-panel-2 p-1">
              {(["week", "month"] as RangeKey[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRange(option)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-all",
                    range === option ? "bg-panel text-ink shadow-sm" : "text-muted hover:text-ink",
                  )}
                >
                  {option === "week" ? t("timetable.week") : t("progress.month")}
                </button>
              ))}
            </div>
          </div>

          <BarChart
            data={chartData}
            goal={dailyGoal}
            formatValue={(value) => (value === 0 ? "0m" : formatDuration(value))}
            ariaLabel={`Study minutes per day for the ${RANGES[range].label.toLowerCase()}`}
          />

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: t("progress.timeInRange"), value: formatDuration(stats.rangeMinutes), icon: Clock3 },
              { label: t("progress.sessionsDone"), value: String(stats.sessionsInRange), icon: CheckCircle2 },
              { label: t("progress.bestDay"), value: stats.bestMinutes > 0 ? formatDateKey(stats.bestKey, "MMM d") : "—", icon: TrendingUp },
              { label: t("progress.goalDays"), value: `${stats.goalDays}/${RANGES[range].days}`, icon: Target },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-xl border border-line bg-panel-2/60 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                    <Icon className="h-3 w-3" /> {item.label}
                  </div>
                  <p className="mt-1.5 text-base font-extrabold tracking-tight text-ink">{item.value}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-4 rounded-xl border border-line bg-panel-2/60 px-4 py-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-ink-2">
              <span>Weekly goal progress this week</span>
              <span>
                {formatDuration(
                  Array.from({ length: 7 }, (_, index) => minutesByDate.get(addDaysKey(startOfWeekKey(today), index)) ?? 0).reduce(
                    (sum, value) => sum + value,
                    0,
                  ),
                )}{" "}
                / {formatDuration(weeklyGoal)}
              </span>
            </div>
            <ProgressBar
              className="mt-2"
              value={percent(
                Array.from({ length: 7 }, (_, index) => minutesByDate.get(addDaysKey(startOfWeekKey(today), index)) ?? 0).reduce(
                  (sum, value) => sum + value,
                  0,
                ),
                weeklyGoal,
              )}
            />
          </div>
        </section>

        {/* Subject-wise progress */}
        <section className="card animate-enter overflow-hidden" style={{ animationDelay: "70ms" }}>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("progress.subjectWise")}</h2>
              <p className="mt-0.5 text-xs text-muted">Chapters completed and time studied in range</p>
            </div>
            <Link href="/settings" className="icon-btn h-8 w-8 rounded-lg" aria-label="Manage subjects" title="Manage subjects">
              <Plus className="h-3.5 w-3.5" />
            </Link>
          </div>
          {subjectStats.length === 0 ? (
            <EmptyState
              icon={BookOpenCheck}
              title={t("progress.noSubjects")}
              description={t("progress.noSubjectsDesc")}
              action={
                <Link href="/settings" className="btn btn-secondary btn-sm">
                  <Plus className="h-3.5 w-3.5" /> {t("progress.addSubjects")}
                </Link>
              }
              className="py-10"
            />
          ) : (
            <div className="space-y-4 p-5">
              {subjectStats.map((item) => (
                <div key={item.subject.id}>
                  <div className="flex items-center justify-between gap-3">
                    <SubjectPill name={item.subject.name} color={item.subject.color} className="font-bold text-ink" />
                    <span className="shrink-0 text-[11px] font-bold tabular-nums text-ink-2">
                      {item.completed}/{item.total} chapters
                    </span>
                  </div>
                  <ProgressBar value={item.percent} color={item.subject.color} className="mt-2" />
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium text-muted">
                    <span>
                      {item.total === 0
                        ? t("progress.noChaptersAdded")
                        : item.inProgress > 0
                          ? `${item.percent}% · ${item.inProgress} ${t("progress.inProgress")}`
                          : `${item.percent}% ${t("progress.complete")}`}
                    </span>
                    <span>{formatDuration(item.minutes)} in range</span>
                  </div>
                </div>
              ))}
              {unassignedMinutes > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-line bg-panel-2/60 px-3.5 py-2.5 text-[11px] font-semibold text-muted">
                  <span>{t("progress.studyWithoutSubject")}</span>
                  <span>{formatDuration(unassignedMinutes)} in range</span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Consistency heatmap */}
        <section className="card animate-enter p-5" style={{ animationDelay: "120ms" }}>
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("progress.studyConsistency")}</h2>
              <p className="mt-0.5 text-xs text-muted">Last five weeks · darker means more minutes studied</p>
            </div>
            <span className="chip border-line bg-panel-2 text-ink-2">
              <CalendarCheck2 className="h-3 w-3 text-accent" />
              {stats.activeDays}/{RANGES[range].days} active days
            </span>
          </div>

          <div className="mx-auto max-w-md">
            <div className="mb-2 grid grid-cols-7 gap-1.5">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <span key={day} className="text-center text-[10px] font-bold uppercase tracking-wider text-muted">
                  {day}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {heatmap.map((cell) => (
                <div
                  key={cell.key}
                  title={cell.future ? formatDateKey(cell.key, "EEE, MMM d") : `${formatDateKey(cell.key, "EEE, MMM d")}: ${cell.minutes > 0 ? formatDuration(cell.minutes) : "No study"}`}
                  className={cn(
                    "aspect-square rounded-lg border transition-transform duration-200 hover:scale-105",
                    cell.future ? "border-line bg-panel-2/30 opacity-40" : "border-line",
                    cell.future ? "" : HEATMAP_LEVELS[cell.level],
                    cell.key === today && "ring-2 ring-accent/60 ring-offset-2 ring-offset-panel",
                  )}
                />
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <p className="text-[11px] text-muted">
                {stats.completedChapters.length > 0
                  ? `${stats.completedChapters.length} chapter${stats.completedChapters.length === 1 ? "" : "s"} completed so far`
                  : "Complete chapters in Settings as you master them"}
              </p>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted">
                Less
                {HEATMAP_LEVELS.map((level, index) => (
                  <span key={index} className={cn("h-3 w-3 rounded-[4px] border border-line", level)} />
                ))}
                More
              </div>
            </div>
          </div>
        </section>

        {/* Recently completed chapters */}
        <section className="card animate-enter overflow-hidden" style={{ animationDelay: "160ms" }}>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("progress.recentlyCompleted")}</h2>
              <p className="mt-0.5 text-xs text-muted">Your latest wins, newest first</p>
            </div>
            <Link href="/settings" className="inline-flex items-center gap-1 text-xs font-bold text-accent transition hover:gap-2">
              Manage <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentCompleted.length === 0 ? (
            <EmptyState
              icon={BookOpenCheck}
              title={t("progress.noCompletedChapters")}
              description={t("progress.noCompletedChaptersDesc")}
              action={
                <Link href="/settings" className="btn btn-secondary btn-sm">
                  {t("progress.openSubjects")} <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
              className="py-10"
            />
          ) : (
            <ul className="divide-y divide-line">
              {recentCompleted.map((chapter) => {
                const subject = subjectMap.get(chapter.subject_id);
                return (
                  <li key={chapter.id} className="flex items-center gap-3.5 px-5 py-3.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-ink">{chapter.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {subject && <SubjectPill name={subject.name} color={subject.color} />}
                        <span className={cn("chip px-2 py-0.5 text-[10px]", CHAPTER_STATUS.completed.tone)}>{t("tasks.completed")}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-muted">
                      {formatTimestamp(chapter.completed_at ?? chapter.updated_at, "MMM d")}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <p className="mt-6 flex items-center justify-center gap-2 text-center text-[11px] font-medium text-muted">
        <Clock3 className="h-3.5 w-3.5" />
        {t("progress.onlyCompletedCount")}
      </p>
    </div>
  );
}
