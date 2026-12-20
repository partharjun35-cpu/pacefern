import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  AiRequestError,
  callAiProvider,
  getAiConfig,
  parseQuiz,
  type StudyBrief,
} from "@/lib/ai-server";
import type { AiMode } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const VALID_MODES: AiMode[] = ["explain", "steps", "summarize", "revision", "quiz"];
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

const globalForRateLimit = globalThis as unknown as { __studyflowAiRate?: Map<string, number[]> };
const rateMap = globalForRateLimit.__studyflowAiRate ?? new Map<string, number[]>();
globalForRateLimit.__studyflowAiRate = rateMap;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const recent = (rateMap.get(userId) ?? []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    rateMap.set(userId, recent);
    return false;
  }
  recent.push(now);
  rateMap.set(userId, recent);
  if (rateMap.size > 2000) {
    for (const [key, times] of rateMap) {
      if (times.every((time) => now - time >= RATE_LIMIT_WINDOW_MS)) rateMap.delete(key);
    }
  }
  return true;
}

function errorResponse(message: string, status: number, code: string, model?: string) {
  return NextResponse.json({ error: message, code, ...(model ? { model } : {}) }, { status });
}

export async function POST(request: Request) {
  try {
    if (!isSupabaseConfigured()) {
      return errorResponse("Supabase is not configured yet. Add your Supabase keys to .env.local.", 503, "AI_NOT_CONFIGURED");
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return errorResponse("Please sign in to use the study assistant.", 401, "UNAUTHENTICATED");
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid request body.", 400, "BAD_REQUEST");
    }

    const input = (body ?? {}) as Record<string, unknown>;
    const mode = typeof input.mode === "string" ? (input.mode as AiMode) : null;
    const subject = typeof input.subject === "string" ? input.subject.trim() : "";
    const chapter = typeof input.chapter === "string" ? input.chapter.trim() : "";
    const details = typeof input.details === "string" ? input.details.trim() : "";

    if (!mode || !VALID_MODES.includes(mode)) {
      return errorResponse("Choose a valid study mode.", 400, "BAD_REQUEST");
    }
    if (!subject || subject.length > 100) {
      return errorResponse("Enter a subject (up to 100 characters).", 400, "BAD_REQUEST");
    }
    if (!chapter || chapter.length > 180) {
      return errorResponse("Enter a chapter or topic (up to 180 characters).", 400, "BAD_REQUEST");
    }
    if (details.length > 6000) {
      return errorResponse("Your extra notes are too long. Keep them under 6,000 characters.", 400, "BAD_REQUEST");
    }

    if (!checkRateLimit(user.id)) {
      return errorResponse("You have sent many requests in a short time. Wait a few minutes and try again.", 429, "RATE_LIMITED");
    }

    const config = getAiConfig();
    if (!config) {
      return errorResponse(
        "The AI assistant is not configured yet. Add AI_API_KEY (and optionally AI_MODEL and AI_BASE_URL) to .env.local, then restart the server.",
        503,
        "AI_NOT_CONFIGURED",
      );
    }

    const brief: StudyBrief = { mode, subject, chapter, details };
    const { content, model } = await callAiProvider(config, brief);

    if (mode === "quiz") {
      const quiz = parseQuiz(content);
      return NextResponse.json({ mode, quiz, model });
    }

    return NextResponse.json({ mode, content, model });
  } catch (error) {
    if (error instanceof AiRequestError) {
      return errorResponse(error.message, error.status, error.code ?? "AI_ERROR");
    }
    console.error("[ai] unexpected route error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("Something went wrong while contacting the AI assistant. Please try again.", 500, "AI_ERROR");
  }
}
