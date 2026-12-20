import type { AiMode, ChapterStatus, Priority, SessionType } from "@/lib/types";

export const SUBJECT_COLORS = [
  { name: "Violet", value: "#8b7cf6" },
  { name: "Blue", value: "#5b9dff" },
  { name: "Cyan", value: "#38bdf8" },
  { name: "Emerald", value: "#34d399" },
  { name: "Amber", value: "#fbbf24" },
  { name: "Rose", value: "#fb7185" },
  { name: "Fuchsia", value: "#e879f9" },
  { name: "Slate", value: "#94a3b8" },
] as const;

export const PRIORITIES: Record<Priority, { label: string; tone: string }> = {
  low: { label: "Low", tone: "text-sky-500 bg-sky-500/10 border-sky-500/20" },
  medium: { label: "Medium", tone: "text-amber-500 bg-amber-500/10 border-amber-500/20" },
  high: { label: "High", tone: "text-rose-500 bg-rose-500/10 border-rose-500/20" },
};

export const CHAPTER_STATUS: Record<ChapterStatus, { label: string; tone: string }> = {
  not_started: { label: "Not started", tone: "text-[var(--muted)] bg-[var(--surface-2)] border-[var(--border)]" },
  in_progress: { label: "In progress", tone: "text-amber-500 bg-amber-500/10 border-amber-500/20" },
  completed: { label: "Completed", tone: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20" },
};

export const SESSION_TYPES: Record<SessionType, { label: string; tone: string }> = {
  study: { label: "Study", tone: "bg-violet-500/10 text-violet-500 border-violet-500/20" },
  revision: { label: "Revision", tone: "bg-sky-500/10 text-sky-500 border-sky-500/20" },
  break: { label: "Break", tone: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
};

export const AI_MODES: { id: AiMode; label: string; short: string; description: string }[] = [
  { id: "explain", label: "Explain simply", short: "Explain", description: "Break a difficult topic into plain language with examples." },
  { id: "steps", label: "Step-by-step", short: "Steps", description: "Walk through a concept or problem in clear, ordered steps." },
  { id: "summarize", label: "Summarize chapter", short: "Summarize", description: "Turn a chapter into key ideas, definitions and takeaways." },
  { id: "revision", label: "Revision notes", short: "Revision", description: "Generate compact notes made for the night before an exam." },
  { id: "quiz", label: "Practice quiz", short: "Quiz", description: "Create multiple-choice questions with answers and explanations." },
];

export const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

export const DEFAULT_CHAPTER_SUGGESTIONS = [
  "Algebra",
  "Trigonometry",
  "Calculus",
  "Mechanics",
  "Thermodynamics",
  "Organic Chemistry",
  "Cell Biology",
  "Grammar",
];
