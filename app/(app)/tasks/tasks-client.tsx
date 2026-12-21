"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  Search,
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
  SubjectPill,
} from "@/components/ui/primitives";
import { useToast } from "@/components/toast-provider";
import { useT } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/client";
import { PRIORITIES } from "@/lib/constants";
import type { Priority, Subject, Task } from "@/lib/types";
import {
  cn,
  defaultDueDateValue,
  formatDeadline,
  fromDateTimeLocalValue,
  getErrorMessage,
  isTaskOverdue,
  relativeDeadline,
  toDateTimeLocalValue,
  todayKey,
} from "@/lib/utils";

type StatusFilter = "all" | "pending" | "completed" | "overdue";

interface TaskFormState {
  title: string;
  description: string;
  subject_id: string;
  due_date: string;
  priority: Priority;
}

function emptyTaskForm(): TaskFormState {
  return {
    title: "",
    description: "",
    subject_id: "",
    due_date: defaultDueDateValue(),
    priority: "medium",
  };
}

export function TasksClient() {
  const { toast } = useToast();
  const t = useT();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskFormState>(emptyTaskForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [tasksRes, subjectsRes] = await Promise.all([
        supabase.from("tasks").select("*").order("due_date", { ascending: true }),
        supabase.from("subjects").select("*").order("name", { ascending: true }),
      ]);
      const firstError = tasksRes.error || subjectsRes.error;
      if (firstError) {
        throw new Error(`${firstError.message} Make sure the database schema from supabase/schema.sql has been applied.`);
      }
      setTasks((tasksRes.data as Task[]) ?? []);
      setSubjects((subjectsRes.data as Subject[]) ?? []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your tasks."));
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
      setForm(emptyTaskForm());
      setFormError(null);
      setModalOpen(true);
    }
  }, []);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((subject) => map.set(subject.id, subject));
    return map;
  }, [subjects]);

  const counts = useMemo(() => {
    const pending = tasks.filter((task) => !task.completed);
    return {
      all: tasks.length,
      pending: pending.length,
      completed: tasks.filter((task) => task.completed).length,
      overdue: pending.filter(isTaskOverdue).length,
      dueToday: pending.filter((task) => {
        const due = new Date(task.due_date);
        return toDateTimeLocalValue(due.toISOString()).slice(0, 10) === todayKey();
      }).length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = tasks.filter((task) => {
      if (statusFilter === "pending" && task.completed) return false;
      if (statusFilter === "completed" && !task.completed) return false;
      if (statusFilter === "overdue" && (task.completed || !isTaskOverdue(task))) return false;
      if (subjectFilter !== "all") {
        if (subjectFilter === "none" && task.subject_id) return false;
        if (subjectFilter !== "none" && task.subject_id !== subjectFilter) return false;
      }
      if (query) {
        const haystack = `${task.title} ${task.description}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const aDue = new Date(a.due_date).getTime();
      const bDue = new Date(b.due_date).getTime();
      return a.completed ? bDue - aDue : aDue - bDue;
    });
  }, [tasks, statusFilter, subjectFilter, search]);

  const hasActiveFilters = statusFilter !== "all" || subjectFilter !== "all" || search.trim().length > 0;

  function openNew() {
    setEditing(null);
    setForm(emptyTaskForm());
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(task: Task) {
    setEditing(task);
    setForm({
      title: task.title,
      description: task.description,
      subject_id: task.subject_id ?? "",
      due_date: toDateTimeLocalValue(task.due_date),
      priority: task.priority,
    });
    setFormError(null);
    setModalOpen(true);
  }

  function clearFilters() {
    setStatusFilter("all");
    setSubjectFilter("all");
    setSearch("");
  }

  async function handleToggleComplete(task: Task) {
    setTogglingId(task.id);
    const nextCompleted = !task.completed;
    const completedAt = nextCompleted ? new Date().toISOString() : null;
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("tasks")
        .update({ completed: nextCompleted, completed_at: completedAt })
        .eq("id", task.id);
      if (updateError) throw updateError;
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, completed: nextCompleted, completed_at: completedAt } : item,
        ),
      );
      toast(nextCompleted ? "Task completed. One less thing to carry." : "Task moved back to pending.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not update this task."), "error");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleSave() {
    setFormError(null);
    const title = form.title.trim();
    if (!title) {
      setFormError("Give this task a clear title.");
      return;
    }
    if (title.length > 160) {
      setFormError("Keep the title under 160 characters.");
      return;
    }
    if (!form.due_date) {
      setFormError("Choose a deadline for this task.");
      return;
    }
    const dueDate = new Date(form.due_date);
    if (Number.isNaN(dueDate.getTime())) {
      setFormError("Choose a valid deadline.");
      return;
    }

    const payload = {
      title,
      description: form.description.trim(),
      subject_id: form.subject_id || null,
      due_date: fromDateTimeLocalValue(form.due_date),
      priority: form.priority,
    };

    setSaving(true);
    try {
      const supabase = createClient();
      if (editing) {
        const { error: updateError } = await supabase.from("tasks").update(payload).eq("id", editing.id);
        if (updateError) throw updateError;
        toast("Task updated.");
      } else {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
        const { error: insertError } = await supabase.from("tasks").insert({ ...payload, user_id: user.id });
        if (insertError) throw insertError;
        toast("Task added.");
      }
      setModalOpen(false);
      setEditing(null);
      await loadData();
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not save this task."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase.from("tasks").delete().eq("id", editing.id);
      if (deleteError) throw deleteError;
      setTasks((current) => current.filter((item) => item.id !== editing.id));
      setConfirmDelete(false);
      setModalOpen(false);
      setEditing(null);
      toast("Task deleted.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete this task."), "error");
    } finally {
      setDeleting(false);
    }
  }

  if (loading && tasks.length === 0 && subjects.length === 0) return <PageSkeleton />;
  if (error && tasks.length === 0 && subjects.length === 0) {
    return <ErrorPanel message={error} onRetry={() => void loadData()} />;
  }

  const filterTabs: { id: StatusFilter; label: string; count: number }[] = [
    { id: "all", label: t("tasks.filterAll"), count: counts.all },
    { id: "pending", label: t("tasks.filterPending"), count: counts.pending },
    { id: "overdue", label: t("tasks.filterOverdue"), count: counts.overdue },
    { id: "completed", label: t("tasks.filterCompleted"), count: counts.completed },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={t("tasks.eyebrow")}
        title={t("tasks.title")}
        description={t("tasks.description")}
        actions={
          <button type="button" onClick={openNew} className="btn btn-primary">
            <Plus className="h-4 w-4" /> {t("tasks.addTask")}
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}

      <div className="stagger mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: t("tasks.pendingTasks"), value: counts.pending, icon: Clock3, tone: "bg-accent-soft text-accent" },
          { label: t("tasks.overdue"), value: counts.overdue, icon: AlertTriangle, tone: "bg-rose-500/10 text-rose-500" },
          { label: t("tasks.dueToday"), value: counts.dueToday, icon: CalendarClock, tone: "bg-amber-500/10 text-amber-500" },
          { label: t("tasks.completed"), value: counts.completed, icon: CheckCircle2, tone: "bg-emerald-500/10 text-emerald-500" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="card flex items-center gap-3 p-4">
              <span className={cn("icon-tile h-10 w-10 rounded-xl", item.tone)}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <div>
                <p className="text-[22px] font-extrabold leading-none tracking-tight text-ink">{item.value}</p>
                <p className="mt-1 text-[11px] font-semibold text-muted">{item.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {counts.overdue > 0 && statusFilter !== "overdue" && (
        <button
          type="button"
          onClick={() => setStatusFilter("overdue")}
          className="animate-enter mb-4 flex w-full items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-left transition hover:bg-rose-500/15"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
          <p className="flex-1 text-[13px] font-semibold text-rose-500">
            {counts.overdue} {t("tasks.overdueTasksNeedAttention")}
          </p>
          <span className="text-xs font-bold text-rose-500">{t("tasks.viewOverdue")}</span>
        </button>
      )}

      {/* Filters */}
      <div className="card animate-enter mb-4 flex flex-col gap-3 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-panel-2 p-1">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all",
                statusFilter === tab.id
                  ? tab.id === "overdue"
                    ? "bg-rose-500/15 text-rose-500"
                    : "bg-panel text-ink shadow-sm"
                  : "text-muted hover:text-ink",
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[10px] font-extrabold",
                  statusFilter === tab.id ? "bg-accent-soft text-accent" : "bg-panel-3 text-muted",
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="input py-2 pl-9 pr-3 text-xs"
              placeholder="Search tasks…"
              aria-label="Search tasks"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
            className="input py-2 text-xs sm:w-44"
            aria-label="Filter by subject"
          >
            <option value="all">All subjects</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
            <option value="none">No subject</option>
          </select>
        </div>
      </div>

      <section className="card animate-enter overflow-hidden">
        {filteredTasks.length === 0 ? (
          tasks.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title={t("tasks.noTasksYet")}
              description={t("tasks.noTasksDesc")}
              action={
                <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                  <Plus className="h-3.5 w-3.5" /> {t("tasks.addFirstTask")}
                </button>
              }
              className="py-16"
            />
          ) : (
            <EmptyState
              icon={Search}
              title={t("tasks.noMatch")}
              description={t("tasks.noMatchDesc")}
              action={
                <button type="button" onClick={clearFilters} className="btn btn-secondary btn-sm">
                  <X className="h-3.5 w-3.5" /> {t("tasks.clearFilters")}
                </button>
              }
              className="py-16"
            />
          )
        ) : (
          <ul className="divide-y divide-line">
            {filteredTasks.map((task) => {
              const overdue = isTaskOverdue(task);
              const subject = task.subject_id ? subjectMap.get(task.subject_id) : null;
              const dueDate = new Date(task.due_date);
              const daysAway = differenceInCalendarDays(dueDate, new Date());
              return (
                <li
                  key={task.id}
                  className={cn(
                    "group flex flex-col gap-3 px-4 py-4 transition-colors sm:flex-row sm:items-start sm:gap-4 sm:px-5",
                    overdue ? "bg-rose-500/[0.035] hover:bg-rose-500/[0.06]" : "hover:bg-panel-2/50",
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleComplete(task)}
                      disabled={togglingId === task.id}
                      aria-label={task.completed ? `Mark ${task.title} as pending` : `Mark ${task.title} as completed`}
                      title={task.completed ? "Mark as pending" : "Mark as completed"}
                      className={cn(
                        "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all",
                        task.completed
                          ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-500"
                          : "border-line-strong bg-panel text-muted hover:border-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-500",
                      )}
                    >
                      {togglingId === task.id ? (
                        <Loader2 className="spinner h-3.5 w-3.5" />
                      ) : task.completed ? (
                        <Check className="h-4 w-4" strokeWidth={2.8} />
                      ) : (
                        <Circle className="h-3.5 w-3.5 opacity-40" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-[14px] font-bold leading-6 text-ink",
                          task.completed && "text-muted line-through",
                        )}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-[12px] leading-5 text-muted">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        {subject ? (
                          <SubjectPill name={subject.name} color={subject.color} />
                        ) : (
                          <span className="text-[11px] font-medium text-muted">No subject</span>
                        )}
                        <span className="h-1 w-1 rounded-full bg-muted/40" />
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-[11px] font-semibold",
                            overdue ? "text-rose-500" : task.completed ? "text-muted" : "text-ink-2",
                          )}
                        >
                          <CalendarClock className="h-3 w-3" />
                          {formatDeadline(task.due_date)}
                        </span>
                        {!task.completed && (
                          <>
                            <span className="h-1 w-1 rounded-full bg-muted/40" />
                            <span
                              className={cn(
                                "text-[11px] font-semibold",
                                overdue ? "text-rose-500" : daysAway <= 1 ? "text-amber-500" : "text-muted",
                              )}
                            >
                              {relativeDeadline(task.due_date)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 pl-[38px] sm:pl-0">
                    <span className={cn("chip", PRIORITIES[task.priority].tone)}>{PRIORITIES[task.priority].label}</span>
                    {overdue && <span className="chip border-rose-500/25 bg-rose-500/10 text-rose-500">Overdue</span>}
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      className="icon-btn h-8 w-8 rounded-lg"
                      aria-label={`Edit ${task.title}`}
                      title="Edit task"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(task);
                        setConfirmDelete(true);
                      }}
                      className="icon-btn h-8 w-8 rounded-lg hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-500"
                      aria-label={`Delete ${task.title}`}
                      title="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {filteredTasks.length > 0 && (
        <p className="mt-3 text-center text-[11px] font-medium text-muted">
          Showing {filteredTasks.length} of {tasks.length} task{tasks.length === 1 ? "" : "s"}
        </p>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? t("tasks.editTask") : t("tasks.addTask")}
        description={editing ? t("tasks.editTaskDesc") : t("tasks.addTaskDesc")}
        closeDisabled={saving}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} disabled={saving} className="btn btn-secondary">
              {t("common.cancel")}
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className="btn btn-primary">
              {saving ? <Loader2 className="spinner h-4 w-4" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? t("common.saving") : editing ? t("tasks.saveChanges") : t("tasks.addTask")}
            </button>
          </>
        }
      >
        {formError && <ErrorBanner message={formError} />}
        <div className="space-y-4">
                      <Labeled label={t("tasks.taskTitle")} htmlFor="task-title">
            <input
              id="task-title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              className="input"
              placeholder="e.g. Finish calculus problem set 3"
              maxLength={160}
            />
          </Labeled>

                      <Labeled label={t("tasks.detailsOptional")} htmlFor="task-description">
            <textarea
              id="task-description"
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              className="input min-h-[92px] resize-y leading-6"
              placeholder="Pages to read, questions to answer, anything useful to remember…"
              maxLength={2000}
            />
          </Labeled>

          <div className="grid gap-4 sm:grid-cols-2">
            <Labeled label={t("tasks.subject")} htmlFor="task-subject">
              <select
                id="task-subject"
                value={form.subject_id}
                onChange={(event) => setForm((current) => ({ ...current, subject_id: event.target.value }))}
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
            <Labeled label={t("tasks.deadline")} htmlFor="task-due">
              <input
                id="task-due"
                type="datetime-local"
                value={form.due_date}
                onChange={(event) => setForm((current) => ({ ...current, due_date: event.target.value }))}
                className="input"
              />
            </Labeled>
          </div>

          <div>
            <span className="label">{t("tasks.priority")}</span>
            <div className="grid grid-cols-3 gap-2">
              {(["low", "medium", "high"] as Priority[]).map((priority) => (
                <button
                  key={priority}
                  type="button"
                  onClick={() => setForm((current) => ({ ...current, priority }))}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-xs font-bold capitalize transition-all",
                    form.priority === priority
                      ? priority === "high"
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-500"
                        : priority === "medium"
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-500"
                          : "border-sky-500/40 bg-sky-500/10 text-sky-500"
                      : "border-line bg-panel-2 text-ink-2 hover:border-line-strong",
                  )}
                >
                  {priority}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title={t("tasks.deleteTask")}
        message={`${editing?.title ?? t("tasks.thisTask")} ${t("tasks.deleteTaskMsg")}`}
        confirmLabel={t("tasks.deleteTask")}
        loading={deleting}
      />
    </div>
  );
}
