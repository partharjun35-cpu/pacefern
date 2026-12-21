"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  GraduationCap,
  Loader2,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Plus,
  Save,
  Sun,
  Target,
  Trash2,
  User,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/modal";
import {
  EmptyState,
  ErrorBanner,
  ErrorPanel,
  Labeled,
  PageHeader,
  PageSkeleton,
} from "@/components/ui/primitives";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/toast-provider";
import { useT } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/client";
import { CHAPTER_STATUS, SUBJECT_COLORS } from "@/lib/constants";
import type { Chapter, ChapterStatus, Profile, Subject, ThemePreference } from "@/lib/types";
import { cn, formatDuration, getErrorMessage } from "@/lib/utils";

type ConfirmTarget = { kind: "subject" | "chapter"; id: string; title: string };

const DAILY_PRESETS = [30, 60, 90, 120, 180, 240];
const WEEKLY_PRESETS = [300, 420, 600, 840, 1200];
const THEME_OPTIONS: { value: ThemePreference; label: string; description: string; icon: typeof Moon }[] = [
  { value: "dark", label: "Dark", description: "Deep charcoal, easy on the eyes at night.", icon: Moon },
  { value: "light", label: "Light", description: "Soft, bright surfaces for daytime study.", icon: Sun },
  { value: "system", label: "System", description: "Follow your device appearance setting.", icon: Monitor },
];

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "subjects", label: "Subjects & chapters" },
  { id: "goals", label: "Study goals" },
  { id: "appearance", label: "Appearance" },
  { id: "notifications", label: "Notifications" },
  { id: "account", label: "Account" },
];

export function SettingsClient() {
  const router = useRouter();
  const { toast } = useToast();
  const t = useT();
  const { setTheme: applyTheme } = useTheme();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Profile form
  const [fullName, setFullName] = useState("");
  const [school, setSchool] = useState("");
  const [grade, setGrade] = useState("");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Goals form
  const [dailyGoal, setDailyGoal] = useState(120);
  const [weeklyGoal, setWeeklyGoal] = useState(840);
  const [goalsError, setGoalsError] = useState<string | null>(null);
  const [savingGoals, setSavingGoals] = useState(false);

  // Appearance
  const [themePref, setThemePref] = useState<ThemePreference>("dark");
  const [savingTheme, setSavingTheme] = useState<ThemePreference | null>(null);

  // Notifications
  const [notifyExams, setNotifyExams] = useState(true);
  const [notifySummary, setNotifySummary] = useState(true);
  const [notifyOverdue, setNotifyOverdue] = useState(true);
  const [savingNotifications, setSavingNotifications] = useState(false);

  // Account deletion
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Subjects
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState<string>(SUBJECT_COLORS[0].value);
  const [addingSubject, setAddingSubject] = useState(false);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectName, setEditSubjectName] = useState("");
  const [editSubjectColor, setEditSubjectColor] = useState<string>(SUBJECT_COLORS[0].value);
  const [savingSubjectEdit, setSavingSubjectEdit] = useState(false);
  const [newChapterTitles, setNewChapterTitles] = useState<Record<string, string>>({});
  const [addingChapterFor, setAddingChapterFor] = useState<string | null>(null);
  const [busyChapterId, setBusyChapterId] = useState<string | null>(null);
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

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

      const [profileRes, subjectsRes, chaptersRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("subjects").select("*").order("name", { ascending: true }),
        supabase.from("chapters").select("*").order("created_at", { ascending: true }),
      ]);
      const firstError = profileRes.error || subjectsRes.error || chaptersRes.error;
      if (firstError) {
        throw new Error(`${firstError.message} Make sure the database schema from supabase/schema.sql has been applied.`);
      }

      const loadedProfile = (profileRes.data as Profile | null) ?? null;
      const loadedSubjects = (subjectsRes.data as Subject[]) ?? [];
      setProfile(loadedProfile);
      setSubjects(loadedSubjects);
      setChapters((chaptersRes.data as Chapter[]) ?? []);
      setExpandedSubjects(new Set(loadedSubjects.map((subject) => subject.id)));

      setFullName(loadedProfile?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? "");
      setSchool(loadedProfile?.school ?? "");
      setGrade(loadedProfile?.grade ?? "");
      setDailyGoal(loadedProfile?.daily_goal_minutes ?? 120);
      setWeeklyGoal(loadedProfile?.weekly_goal_minutes ?? 840);
      setThemePref(loadedProfile?.theme ?? "dark");
      setNotifyExams(loadedProfile?.notify_exam_reminders ?? true);
      setNotifySummary(loadedProfile?.notify_daily_summary ?? true);
      setNotifyOverdue(loadedProfile?.notify_overdue_tasks ?? true);

      if (!loadedProfile) {
        throw new Error("Your profile row is missing. Run supabase/schema.sql again to restore the new-user trigger.");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your settings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const chaptersBySubject = useMemo(() => {
    const map = new Map<string, Chapter[]>();
    chapters.forEach((chapter) => {
      const list = map.get(chapter.subject_id) ?? [];
      list.push(chapter);
      map.set(chapter.subject_id, list);
    });
    return map;
  }, [chapters]);

  // ---------------------------------------------------------------------------
  // Profile, goals, appearance, notifications
  // ---------------------------------------------------------------------------

  async function handleSaveProfile() {
    setProfileError(null);
    if (!fullName.trim()) {
      setProfileError("Please enter your name.");
      return;
    }
    if (fullName.trim().length > 80) {
      setProfileError("Keep your name under 80 characters.");
      return;
    }
    if (school.length > 120 || grade.length > 80) {
      setProfileError("School or grade is too long.");
      return;
    }
    setSavingProfile(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
      const payload = { full_name: fullName.trim(), school: school.trim(), grade: grade.trim() };
      const { data, error: updateError } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", user.id)
        .select("*")
        .single();
      if (updateError) throw updateError;
      setProfile(data as Profile);
      toast("Profile saved.");
      router.refresh();
    } catch (err) {
      setProfileError(getErrorMessage(err, "Could not save your profile."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveGoals() {
    setGoalsError(null);
    if (!Number.isFinite(dailyGoal) || dailyGoal < 15 || dailyGoal > 1440) {
      setGoalsError("Daily goal must be between 15 and 1,440 minutes.");
      return;
    }
    if (!Number.isFinite(weeklyGoal) || weeklyGoal < 30 || weeklyGoal > 10080) {
      setGoalsError("Weekly goal must be between 30 and 10,080 minutes.");
      return;
    }
    setSavingGoals(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
      const payload = { daily_goal_minutes: Math.round(dailyGoal), weekly_goal_minutes: Math.round(weeklyGoal) };
      const { data, error: updateError } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", user.id)
        .select("*")
        .single();
      if (updateError) throw updateError;
      setProfile(data as Profile);
      toast("Study goals updated.");
      router.refresh();
    } catch (err) {
      setGoalsError(getErrorMessage(err, "Could not save your goals."));
    } finally {
      setSavingGoals(false);
    }
  }

  async function handleThemeChange(next: ThemePreference) {
    const previous = themePref;
    setThemePref(next);
    applyTheme(next);
    setSavingTheme(next);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
      const { error: updateError } = await supabase.from("profiles").update({ theme: next }).eq("id", user.id);
      if (updateError) throw updateError;
      setProfile((current) => (current ? { ...current, theme: next } : current));
      toast(`${THEME_OPTIONS.find((option) => option.value === next)?.label} theme selected.`);
    } catch (err) {
      setThemePref(previous);
      applyTheme(previous);
      toast(getErrorMessage(err, "Could not save your theme preference."), "error");
    } finally {
      setSavingTheme(null);
    }
  }

  async function handleSaveNotifications() {
    setSavingNotifications(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
      const payload = {
        notify_exam_reminders: notifyExams,
        notify_daily_summary: notifySummary,
        notify_overdue_tasks: notifyOverdue,
      };
      const { data, error: updateError } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", user.id)
        .select("*")
        .single();
      if (updateError) throw updateError;
      setProfile(data as Profile);
      toast("Notification preferences saved.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not save notification preferences."), "error");
    } finally {
      setSavingNotifications(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Subjects & chapters
  // ---------------------------------------------------------------------------

  async function handleAddSubject(event: React.FormEvent) {
    event.preventDefault();
    setSubjectError(null);
    const name = newSubjectName.trim();
    if (!name) {
      setSubjectError("Enter a subject name first.");
      return;
    }
    if (name.length > 60) {
      setSubjectError("Keep subject names under 60 characters.");
      return;
    }
    if (subjects.some((subject) => subject.name.toLowerCase() === name.toLowerCase())) {
      setSubjectError("You already have a subject with that name.");
      return;
    }
    setAddingSubject(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
      const { data, error: insertError } = await supabase
        .from("subjects")
        .insert({ user_id: user.id, name, color: newSubjectColor })
        .select("*")
        .single();
      if (insertError) {
        if (insertError.code === "23505") throw new Error("You already have a subject with that name.");
        throw insertError;
      }
      const created = data as Subject;
      setSubjects((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      setExpandedSubjects((current) => new Set(current).add(created.id));
      setNewSubjectName("");
      setNewSubjectColor(SUBJECT_COLORS[(subjects.length + 1) % SUBJECT_COLORS.length].value);
      toast(`${created.name} added. Now add its chapters below.`);
    } catch (err) {
      setSubjectError(getErrorMessage(err, "Could not add this subject."));
    } finally {
      setAddingSubject(false);
    }
  }

  function startEditSubject(subject: Subject) {
    setEditingSubjectId(subject.id);
    setEditSubjectName(subject.name);
    setEditSubjectColor(subject.color);
  }

  async function handleSaveSubjectEdit(subject: Subject) {
    const name = editSubjectName.trim();
    if (!name) {
      toast("Subject name cannot be empty.", "error");
      return;
    }
    if (name.length > 60) {
      toast("Keep subject names under 60 characters.", "error");
      return;
    }
    if (subjects.some((item) => item.id !== subject.id && item.name.toLowerCase() === name.toLowerCase())) {
      toast("You already have a subject with that name.", "error");
      return;
    }
    setSavingSubjectEdit(true);
    try {
      const supabase = createClient();
      const { data, error: updateError } = await supabase
        .from("subjects")
        .update({ name, color: editSubjectColor })
        .eq("id", subject.id)
        .select("*")
        .single();
      if (updateError) {
        if (updateError.code === "23505") throw new Error("You already have a subject with that name.");
        throw updateError;
      }
      setSubjects((current) =>
        current.map((item) => (item.id === subject.id ? (data as Subject) : item)).sort((a, b) => a.name.localeCompare(b.name)),
      );
      setEditingSubjectId(null);
      toast("Subject updated.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not update this subject."), "error");
    } finally {
      setSavingSubjectEdit(false);
    }
  }

  async function handleAddChapter(subject: Subject) {
    const title = (newChapterTitles[subject.id] ?? "").trim();
    if (!title) {
      toast("Type a chapter name first.", "error");
      return;
    }
    if (title.length > 160) {
      toast("Keep chapter names under 160 characters.", "error");
      return;
    }
    const existing = chaptersBySubject.get(subject.id) ?? [];
    if (existing.some((chapter) => chapter.title.toLowerCase() === title.toLowerCase())) {
      toast("This subject already has a chapter with that name.", "error");
      return;
    }
    setAddingChapterFor(subject.id);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
      const { data, error: insertError } = await supabase
        .from("chapters")
        .insert({ user_id: user.id, subject_id: subject.id, title, status: "not_started" })
        .select("*")
        .single();
      if (insertError) {
        if (insertError.code === "23505") throw new Error("This subject already has a chapter with that name.");
        throw insertError;
      }
      setChapters((current) => [...current, data as Chapter]);
      setNewChapterTitles((current) => ({ ...current, [subject.id]: "" }));
    } catch (err) {
      toast(getErrorMessage(err, "Could not add this chapter."), "error");
    } finally {
      setAddingChapterFor(null);
    }
  }

  async function handleChapterStatus(chapter: Chapter, status: ChapterStatus) {
    if (chapter.status === status) return;
    setBusyChapterId(chapter.id);
    const completedAt = status === "completed" ? new Date().toISOString() : null;
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("chapters")
        .update({ status, completed_at: completedAt })
        .eq("id", chapter.id);
      if (updateError) throw updateError;
      setChapters((current) =>
        current.map((item) => (item.id === chapter.id ? { ...item, status, completed_at: completedAt } : item)),
      );
      if (status === "completed") toast(`“${chapter.title}” marked as completed.`);
    } catch (err) {
      toast(getErrorMessage(err, "Could not update this chapter."), "error");
    } finally {
      setBusyChapterId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      if (confirmTarget.kind === "subject") {
        const { error: deleteError } = await supabase.from("subjects").delete().eq("id", confirmTarget.id);
        if (deleteError) throw deleteError;
        setSubjects((current) => current.filter((subject) => subject.id !== confirmTarget.id));
        setChapters((current) => current.filter((chapter) => chapter.subject_id !== confirmTarget.id));
        setExpandedSubjects((current) => {
          const next = new Set(current);
          next.delete(confirmTarget.id);
          return next;
        });
        if (editingSubjectId === confirmTarget.id) setEditingSubjectId(null);
        toast("Subject deleted.");
      } else {
        const { error: deleteError } = await supabase.from("chapters").delete().eq("id", confirmTarget.id);
        if (deleteError) throw deleteError;
        setChapters((current) => current.filter((chapter) => chapter.id !== confirmTarget.id));
        toast("Chapter deleted.");
      }
      setConfirmTarget(null);
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete this item."), "error");
    } finally {
      setDeleting(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setDeleteError('Type DELETE to confirm.');
      return;
    }
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      const response = await fetch("/api/account", { method: "DELETE" });
      const payload = (await response.json().catch(() => null)) as { error?: string; ok?: boolean } | null;
      if (!response.ok || !payload?.ok) {
        throw new Error(payload?.error ?? "Could not delete your account. Please try again.");
      }
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // The account is already deleted; the server cleared the session cookies.
      }
      toast("Your account and data were deleted.");
      router.push("/");
      router.refresh();
    } catch (err) {
      setDeleteError(getErrorMessage(err, "Could not delete your account. Please try again."));
      setDeletingAccount(false);
    }
  }

  function toggleExpanded(subjectId: string) {
    setExpandedSubjects((current) => {
      const next = new Set(current);
      if (next.has(subjectId)) next.delete(subjectId);
      else next.add(subjectId);
      return next;
    });
  }

  if (loading && !profile) return <PageSkeleton />;
  if (error && !profile) return <ErrorPanel message={error} onRetry={() => void loadData()} />;
  if (!profile) return null;

  return (
    <div>
      <PageHeader
        eyebrow={t("settings.eyebrow")}
        title={t("settings.title")}
        description={t("settings.description")}
      />

      {error && <ErrorBanner message={error} />}

      <nav className="animate-enter mb-5 flex gap-1.5 overflow-x-auto rounded-2xl border border-line bg-panel/70 p-1.5 backdrop-blur">
        {SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold text-ink-2 transition hover:bg-panel-2 hover:text-ink"
          >
            {t(`settings.section.${section.id}`)}
          </a>
        ))}
      </nav>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Profile */}
        <section id="profile" className="card animate-enter scroll-mt-24 p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="icon-tile h-10 w-10 rounded-xl bg-accent-soft text-accent">
              <User className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("settings.yourProfile")}</h2>
              <p className="mt-0.5 text-xs text-muted">How Pacefern greets you</p>
            </div>
          </div>

          {profileError && <ErrorBanner message={profileError} />}

          <div className="space-y-4">
            <Labeled label="Full name" htmlFor="settings-name">
              <input
                id="settings-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="input"
                placeholder="Alex Morgan"
                maxLength={80}
                autoComplete="name"
              />
            </Labeled>
            <Labeled label="Email address" htmlFor="settings-email" hint="Sign-in email. It cannot be changed here.">
              <input id="settings-email" value={profile.email} className="input" disabled readOnly />
            </Labeled>
            <div className="grid gap-4 sm:grid-cols-2">
              <Labeled label="School or college" htmlFor="settings-school">
                <input
                  id="settings-school"
                  value={school}
                  onChange={(event) => setSchool(event.target.value)}
                  className="input"
                  placeholder="Optional"
                  maxLength={120}
                />
              </Labeled>
              <Labeled label="Grade or year" htmlFor="settings-grade">
                <input
                  id="settings-grade"
                  value={grade}
                  onChange={(event) => setGrade(event.target.value)}
                  className="input"
                  placeholder="e.g. Grade 11"
                  maxLength={80}
                />
              </Labeled>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button type="button" onClick={() => void handleSaveProfile()} disabled={savingProfile} className="btn btn-primary">
              {savingProfile ? <Loader2 className="spinner h-4 w-4" /> : <Save className="h-4 w-4" />}
              {savingProfile ? "Saving…" : "Save profile"}
            </button>
          </div>
        </section>

        {/* Goals */}
        <section id="goals" className="card animate-enter scroll-mt-24 p-5 sm:p-6" style={{ animationDelay: "60ms" }}>
          <div className="mb-5 flex items-center gap-3">
            <span className="icon-tile h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Target className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("settings.studyGoals")}</h2>
              <p className="mt-0.5 text-xs text-muted">Used for progress rings and goal lines on your charts</p>
            </div>
          </div>

          {goalsError && <ErrorBanner message={goalsError} />}

          <div className="space-y-5">
            <div>
              <Labeled label="Daily study goal (minutes)" htmlFor="goal-daily" hint={`That is ${formatDuration(Math.max(0, dailyGoal || 0))} per day.`}>
                <input
                  id="goal-daily"
                  type="number"
                  min={15}
                  max={1440}
                  step={15}
                  value={Number.isFinite(dailyGoal) ? dailyGoal : ""}
                  onChange={(event) => setDailyGoal(Number(event.target.value))}
                  className="input"
                />
              </Labeled>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DAILY_PRESETS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => setDailyGoal(minutes)}
                    className={cn(
                      "chip transition",
                      dailyGoal === minutes
                        ? "border-accent/50 bg-accent-soft text-accent"
                        : "border-line bg-panel-2 text-muted hover:border-line-strong hover:text-ink",
                    )}
                  >
                    {formatDuration(minutes)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Labeled label="Weekly study goal (minutes)" htmlFor="goal-weekly" hint={`That is ${formatDuration(Math.max(0, weeklyGoal || 0))} per week.`}>
                <input
                  id="goal-weekly"
                  type="number"
                  min={30}
                  max={10080}
                  step={30}
                  value={Number.isFinite(weeklyGoal) ? weeklyGoal : ""}
                  onChange={(event) => setWeeklyGoal(Number(event.target.value))}
                  className="input"
                />
              </Labeled>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {WEEKLY_PRESETS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => setWeeklyGoal(minutes)}
                    className={cn(
                      "chip transition",
                      weeklyGoal === minutes
                        ? "border-accent/50 bg-accent-soft text-accent"
                        : "border-line bg-panel-2 text-muted hover:border-line-strong hover:text-ink",
                    )}
                  >
                    {formatDuration(minutes)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button type="button" onClick={() => void handleSaveGoals()} disabled={savingGoals} className="btn btn-primary">
              {savingGoals ? <Loader2 className="spinner h-4 w-4" /> : <Save className="h-4 w-4" />}
              {savingGoals ? "Saving…" : "Save goals"}
            </button>
          </div>
        </section>
      </div>

      {/* Subjects & chapters */}
      <section id="subjects" className="card animate-enter mt-4 scroll-mt-24 p-5 sm:p-6" style={{ animationDelay: "100ms" }}>
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="icon-tile h-10 w-10 rounded-xl bg-sky-500/10 text-sky-500">
              <BookOpen className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("settings.subjectsChapters")}</h2>
              <p className="mt-0.5 text-xs text-muted">
                Used across your timetable, tasks, exams, notes and progress. Mark chapters as you learn them.
              </p>
            </div>
          </div>
          <span className="chip w-fit border-line bg-panel-2 text-ink-2">
            {subjects.length} subject{subjects.length === 1 ? "" : "s"} · {chapters.length} chapter{chapters.length === 1 ? "" : "s"}
          </span>
        </div>

        {subjectError && <ErrorBanner message={subjectError} />}

        <form onSubmit={handleAddSubject} className="mb-5 rounded-2xl border border-line bg-panel-2/50 p-4">
          <span className="label">Add a subject</span>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="flex-1">
              <label htmlFor="new-subject-name" className="sr-only">
                Subject name
              </label>
              <input
                id="new-subject-name"
                value={newSubjectName}
                onChange={(event) => setNewSubjectName(event.target.value)}
                className="input"
                placeholder="e.g. Physics"
                maxLength={60}
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Subject color">
                {SUBJECT_COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    onClick={() => setNewSubjectColor(color.value)}
                    aria-label={`Choose ${color.name}`}
                    aria-pressed={newSubjectColor === color.value}
                    title={color.name}
                    className={cn(
                      "h-8 w-8 rounded-xl border-2 transition-all duration-200 hover:scale-110",
                      newSubjectColor === color.value
                        ? "border-ink scale-110 shadow-sm"
                        : "border-transparent opacity-75 hover:opacity-100",
                    )}
                    style={{ backgroundColor: color.value }}
                  >
                    {newSubjectColor === color.value && <Check className="mx-auto h-4 w-4 text-white" strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" disabled={addingSubject} className="btn btn-primary shrink-0">
              {addingSubject ? <Loader2 className="spinner h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {addingSubject ? "Adding…" : "Add subject"}
            </button>
          </div>
        </form>

        {subjects.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No subjects yet"
            description="Add your first subject above, then break it into chapters. Everything else in Pacefern builds on these."
          />
        ) : (
          <div className="space-y-3">
            {subjects.map((subject) => {
              const subjectChapters = chaptersBySubject.get(subject.id) ?? [];
              const completedCount = subjectChapters.filter((chapter) => chapter.status === "completed").length;
              const expanded = expandedSubjects.has(subject.id);
              const isEditing = editingSubjectId === subject.id;
              return (
                <div key={subject.id} className="overflow-hidden rounded-2xl border border-line bg-panel-2/30">
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    {isEditing ? (
                      <div className="flex flex-1 flex-col gap-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <input
                            value={editSubjectName}
                            onChange={(event) => setEditSubjectName(event.target.value)}
                            className="input py-2"
                            maxLength={60}
                            aria-label="Edit subject name"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            {SUBJECT_COLORS.map((color) => (
                              <button
                                key={color.value}
                                type="button"
                                onClick={() => setEditSubjectColor(color.value)}
                                aria-label={`Choose ${color.name}`}
                                className={cn(
                                  "h-7 w-7 rounded-lg border-2 transition hover:scale-110",
                                  editSubjectColor === color.value ? "border-ink scale-110" : "border-transparent opacity-75",
                                )}
                                style={{ backgroundColor: color.value }}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSaveSubjectEdit(subject)}
                            disabled={savingSubjectEdit}
                            className="btn btn-primary btn-sm"
                          >
                            {savingSubjectEdit ? <Loader2 className="spinner h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                            Save
                          </button>
                          <button type="button" onClick={() => setEditingSubjectId(null)} className="btn btn-secondary btn-sm">
                            <X className="h-3.5 w-3.5" /> Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleExpanded(subject.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          aria-expanded={expanded}
                        >
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white"
                            style={{ backgroundColor: subject.color }}
                          >
                            {subject.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-bold text-ink">{subject.name}</span>
                            <span className="mt-0.5 block text-[11px] font-medium text-muted">
                              {subjectChapters.length === 0
                                ? "No chapters yet"
                                : `${completedCount}/${subjectChapters.length} chapter${subjectChapters.length === 1 ? "" : "s"} completed`}
                            </span>
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditSubject(subject)}
                            className="icon-btn h-8 w-8 rounded-lg"
                            aria-label={`Edit ${subject.name}`}
                            title="Edit subject"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmTarget({ kind: "subject", id: subject.id, title: subject.name })}
                            className="icon-btn h-8 w-8 rounded-lg hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-500"
                            aria-label={`Delete ${subject.name}`}
                            title="Delete subject"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleExpanded(subject.id)}
                            className="icon-btn h-8 w-8 rounded-lg"
                            aria-label={expanded ? `Hide chapters for ${subject.name}` : `Show chapters for ${subject.name}`}
                            aria-expanded={expanded}
                          >
                            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {expanded && !isEditing && (
                    <div className="border-t border-line bg-panel/40 p-4">
                      {subjectChapters.length === 0 ? (
                        <p className="mb-3 rounded-xl border border-dashed border-line px-3.5 py-3 text-[12px] text-muted">
                          No chapters in {subject.name} yet. Add the first one below.
                        </p>
                      ) : (
                        <ul className="mb-3 space-y-2">
                          {subjectChapters.map((chapter) => {
                            const busy = busyChapterId === chapter.id;
                            return (
                              <li
                                key={chapter.id}
                                className="flex flex-col gap-2 rounded-xl border border-line bg-panel px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: chapter.status === "completed" ? "#34d399" : chapter.status === "in_progress" ? "#fbbf24" : subject.color }}
                                  />
                                  <p
                                    className={cn(
                                      "truncate text-[13px] font-semibold",
                                      chapter.status === "completed" ? "text-muted line-through" : "text-ink",
                                    )}
                                  >
                                    {chapter.title}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2 pl-4 sm:pl-0">
                                  <div className="relative">
                                    <select
                                      value={chapter.status}
                                      onChange={(event) => void handleChapterStatus(chapter, event.target.value as ChapterStatus)}
                                      disabled={busy}
                                      aria-label={`Status for ${chapter.title}`}
                                      className={cn(
                                        "cursor-pointer appearance-none rounded-lg border py-1.5 pl-2.5 pr-7 text-[11px] font-bold outline-none transition focus:ring-2 focus:ring-[var(--ring)] disabled:opacity-60",
                                        CHAPTER_STATUS[chapter.status].tone,
                                      )}
                                    >
                                      {(Object.keys(CHAPTER_STATUS) as ChapterStatus[]).map((status) => (
                                        <option key={status} value={status}>
                                          {CHAPTER_STATUS[status].label}
                                        </option>
                                      ))}
                                    </select>
                                    {busy ? (
                                      <Loader2 className="spinner pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
                                    ) : (
                                      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-current opacity-70" />
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmTarget({ kind: "chapter", id: chapter.id, title: chapter.title })}
                                    className="icon-btn h-7 w-7 rounded-lg hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-500"
                                    aria-label={`Delete chapter ${chapter.title}`}
                                    title="Delete chapter"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <label htmlFor={`new-chapter-${subject.id}`} className="sr-only">
                          New chapter for {subject.name}
                        </label>
                        <input
                          id={`new-chapter-${subject.id}`}
                          value={newChapterTitles[subject.id] ?? ""}
                          onChange={(event) =>
                            setNewChapterTitles((current) => ({ ...current, [subject.id]: event.target.value }))
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void handleAddChapter(subject);
                            }
                          }}
                          className="input flex-1 py-2 text-[13px]"
                          placeholder={`Add a chapter to ${subject.name}…`}
                          maxLength={160}
                        />
                        <button
                          type="button"
                          onClick={() => void handleAddChapter(subject)}
                          disabled={addingChapterFor === subject.id}
                          className="btn btn-secondary btn-sm shrink-0"
                        >
                          {addingChapterFor === subject.id ? <Loader2 className="spinner h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          Add chapter
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Appearance */}
        <section id="appearance" className="card animate-enter scroll-mt-24 p-5 sm:p-6" style={{ animationDelay: "140ms" }}>
          <div className="mb-5 flex items-center gap-3">
            <span className="icon-tile h-10 w-10 rounded-xl bg-violet-500/10 text-violet-500">
              <Palette className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("settings.appearance")}</h2>
              <p className="mt-0.5 text-xs text-muted">Choose how Pacefern looks. The switch at the top changes it instantly.</p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Theme preference">
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = themePref === option.value;
              const busy = savingTheme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => void handleThemeChange(option.value)}
                  disabled={savingTheme !== null}
                  className={cn(
                    "flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all duration-200",
                    active
                      ? "border-accent/50 bg-accent-soft shadow-[0_0_0_3px_var(--accent-soft)]"
                      : "border-line bg-panel-2/60 hover:border-line-strong hover:bg-panel-2",
                  )}
                >
                  <span className="flex w-full items-center justify-between">
                    <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-lg", active ? "bg-panel text-accent" : "bg-panel text-muted")}>
                      <Icon className="h-4 w-4" />
                    </span>
                    {busy ? (
                      <Loader2 className="spinner h-3.5 w-3.5 text-accent" />
                    ) : active ? (
                      <Check className="h-4 w-4 text-accent" strokeWidth={2.8} />
                    ) : null}
                  </span>
                  <span className="mt-3 text-[13px] font-bold text-ink">{t(`settings.theme.${option.value}`)}</span>
                  <span className="mt-1 text-[11px] leading-4 text-muted">{t(`settings.theme.${option.value}Desc`)}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Notifications */}
        <section id="notifications" className="card animate-enter scroll-mt-24 p-5 sm:p-6" style={{ animationDelay: "180ms" }}>
          <div className="mb-5 flex items-center gap-3">
            <span className="icon-tile h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500">
              <Bell className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">{t("settings.notifications")}</h2>
              <p className="mt-0.5 text-xs text-muted">Choose which reminders matter to you</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {[
              {
                checked: notifyExams,
                onChange: setNotifyExams,
                title: t("settings.notifyExams"),
                text: t("settings.notifyExamsText"),
              },
              {
                checked: notifySummary,
                onChange: setNotifySummary,
                title: t("settings.notifySummary"),
                text: t("settings.notifySummaryText"),
              },
              {
                checked: notifyOverdue,
                onChange: setNotifyOverdue,
                title: t("settings.notifyOverdue"),
                text: t("settings.notifyOverdueText"),
              },
            ].map((item) => (
              <div key={item.title} className="flex items-center justify-between gap-4 rounded-xl border border-line bg-panel-2/50 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-muted">{item.text}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  aria-label={item.title}
                  onClick={() => item.onChange(!item.checked)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                    item.checked ? "border-transparent bg-gradient-to-r from-[#7c6cf6] to-[#5b8dff]" : "border-line bg-panel-3",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
                      item.checked ? "translate-x-[22px]" : "translate-x-[3px]",
                    )}
                  />
                </button>
              </div>
            ))}
          </div>

          <p className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-panel-2/50 px-3.5 py-3 text-[11px] leading-5 text-muted">
            <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            These preferences are saved to your profile. Email and push delivery are not included in this build, so
            reminders appear inside Pacefern only.
          </p>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => void handleSaveNotifications()}
              disabled={savingNotifications}
              className="btn btn-primary"
            >
              {savingNotifications ? <Loader2 className="spinner h-4 w-4" /> : <Save className="h-4 w-4" />}
              {savingNotifications ? "Saving…" : "Save preferences"}
            </button>
          </div>
        </section>
      </div>

      {/* Account */}
      <section id="account" className="card animate-enter mt-4 scroll-mt-24 border-rose-500/25 p-5 sm:p-6" style={{ animationDelay: "220ms" }}>
        <div className="mb-4 flex items-center gap-3">
          <span className="icon-tile h-10 w-10 rounded-xl bg-rose-500/10 text-rose-500">
            <Trash2 className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-ink">Delete account</h2>
            <p className="mt-0.5 text-xs text-muted">Permanently remove your account and all of your Pacefern data</p>
          </div>
        </div>
        <p className="text-[13px] leading-6 text-ink-2">
          This deletes your profile, subjects, chapters, tasks, exams, chapters linked to exams, timetable sessions, notes
          and your sign-in record. It cannot be undone. {" "}
          <Link href="/privacy" className="font-semibold text-accent underline underline-offset-2">
            Privacy policy
          </Link>
          .
        </p>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText("");
              setDeleteError(null);
              setDeleteOpen(true);
            }}
            className="btn border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/15"
          >
            <Trash2 className="h-4 w-4" />
            Delete my account
          </button>
        </div>
      </section>

      {/* Delete account dialog */}
      {deleteOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="delete-account-title">
          <button
            type="button"
            aria-label="Cancel account deletion"
            className="animate-fade absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
            onClick={() => !deletingAccount && setDeleteOpen(false)}
          />
          <div className="animate-enter relative w-full max-w-md rounded-2xl border border-line bg-panel p-5 shadow-[var(--shadow-pop)] sm:p-6">
            <div className="mb-3 flex items-center gap-3">
              <span className="icon-tile h-9 w-9 rounded-xl bg-rose-500/10 text-rose-500">
                <Trash2 className="h-[18px] w-[18px]" />
              </span>
              <h3 id="delete-account-title" className="text-base font-extrabold tracking-tight text-ink">
                Delete your account?
              </h3>
            </div>
            <p className="text-[13px] leading-6 text-ink-2">
              This permanently deletes your account and every row you own in Pacefern: profile, subjects, chapters, tasks,
              exams, exam chapter ticks, timetable sessions and notes. This action cannot be undone.
            </p>
            {deleteError && <ErrorBanner message={deleteError} />}
            <div className="mt-4">
              <Labeled label='Type DELETE to confirm' htmlFor="delete-account-confirm">
                <input
                  id="delete-account-confirm"
                  value={deleteConfirmText}
                  onChange={(event) => setDeleteConfirmText(event.target.value)}
                  className="input"
                  placeholder="DELETE"
                  autoComplete="off"
                  disabled={deletingAccount}
                />
              </Labeled>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                disabled={deletingAccount}
                className="btn btn-secondary"
              >
                <X className="h-4 w-4" />
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteAccount()}
                disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== "DELETE"}
                className="btn border border-transparent bg-rose-500 text-white hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deletingAccount ? <Loader2 className="spinner h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                {deletingAccount ? "Deleting…" : "Delete account forever"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmDelete}
        title={confirmTarget?.kind === "subject" ? "Delete this subject?" : "Delete this chapter?"}
        message={
          confirmTarget?.kind === "subject"
            ? `“${confirmTarget?.title}” and all of its chapters will be deleted. Your tasks, exams, notes and sessions for this subject will stay, but they will no longer be linked to it.`
            : `“${confirmTarget?.title}” will be removed from this subject, from any exam syllabus and from planner chapter lists. Tasks, notes and sessions that pointed to it stay, but become unlinked.`
        }
        confirmLabel={confirmTarget?.kind === "subject" ? "Delete subject" : "Delete chapter"}
        loading={deleting}
      />
    </div>
  );
}
