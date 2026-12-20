export type ThemePreference = "dark" | "light" | "system";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  school: string;
  grade: string;
  daily_goal_minutes: number;
  weekly_goal_minutes: number;
  theme: ThemePreference;
  notify_exam_reminders: boolean;
  notify_daily_summary: boolean;
  notify_overdue_tasks: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export type ChapterStatus = "not_started" | "in_progress" | "completed";

export interface Chapter {
  id: string;
  user_id: string;
  subject_id: string;
  title: string;
  status: ChapterStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type Priority = "low" | "medium" | "high";

export interface Task {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  description: string;
  due_date: string;
  priority: Priority;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Exam {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  exam_date: string;
  start_time: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ExamChapter {
  exam_id: string;
  chapter_id: string;
  user_id: string;
  completed: boolean;
}

export type SessionType = "study" | "revision" | "break";

export interface ScheduleSession {
  id: string;
  user_id: string;
  subject_id: string | null;
  chapter_id: string | null;
  exam_id: string | null;
  title: string;
  date: string;
  start_time: string;
  duration_minutes: number;
  session_type: SessionType;
  completed: boolean;
  completed_at: string | null;
  generated: boolean;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  user_id: string;
  subject_id: string | null;
  chapter_id: string | null;
  title: string;
  content: string;
  source: "manual" | "ai";
  created_at: string;
  updated_at: string;
}

export interface Resource {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  url: string;
  created_at: string;
  updated_at: string;
}

export type AiMode = "explain" | "steps" | "summarize" | "revision" | "quiz";

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AiResponseBody {
  mode: AiMode;
  content?: string;
  quiz?: QuizQuestion[];
  model?: string;
  error?: string;
}

export interface NewSessionInput {
  subject_id: string | null;
  chapter_id: string | null;
  exam_id?: string | null;
  title: string;
  date: string;
  start_time: string;
  duration_minutes: number;
  session_type: SessionType;
  generated?: boolean;
}
