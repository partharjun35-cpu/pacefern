import type { AiMode, QuizQuestion } from "@/lib/types";

export const AI_DEFAULT_BASE_URL = "https://ark.ap-southeast.bytepluses.com/api/v3";
export const AI_DEFAULT_MODEL = "dola-seed-2-1-turbo-260628";

export interface AiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function getAiConfig(): AiConfig | null {
  const apiKey = (process.env.AI_API_KEY ?? "").trim();
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: (process.env.AI_BASE_URL ?? "").trim() || AI_DEFAULT_BASE_URL,
    model: (process.env.AI_MODEL ?? "").trim() || AI_DEFAULT_MODEL,
  };
}

export interface StudyBrief {
  mode: AiMode;
  subject: string;
  chapter: string;
  details: string;
}

const MODE_INSTRUCTIONS: Record<AiMode, string> = {
  explain: `Explain the topic in simple, everyday language for a student. Use this structure:
## In simple words
A short, clear explanation.
## A helpful analogy
One concrete analogy that makes the idea click.
## A worked example
Walk through a small example.
## Common mistake
One mistake students often make, and how to avoid it.
## Check yourself
Two short questions the student can answer to test understanding.
Keep it between 250 and 450 words. Avoid unnecessary jargon; define terms you must use.`,
  steps: `Give a clear step-by-step walkthrough that a student can follow on their own. Use this structure:
## Before you start
What the student needs to know or have ready.
## Step-by-step
Numbered steps. Put the goal of each step in bold, then explain what to do and why. Include a small worked example inside the steps when the topic allows it.
## Quick check
One short question to confirm the student can repeat the process.
Keep it between 250 and 550 words. Do not skip steps or combine unrelated ideas.`,
  summarize: `Create a clear chapter summary for revision. Use this structure:
## Big picture
Two or three sentences on what this chapter is about and why it matters.
## Key ideas
A concise bullet list of the most important ideas.
## Key terms
A Markdown table with two columns: Term and Meaning. Include 4 to 8 terms.
## Formulas and rules
Only the formulas or rules that are central to the chapter. If there are none, say so.
## Quick recap
Three bullets a student can use as a final check.
If the student supplies chapter text or notes, base the summary only on that material and do not invent facts. If no material is supplied, give a careful standard-curriculum overview and add a short note at the top saying it is a general overview.`,
  revision: `Create compact, exam-ready revision notes. Use this structure:
## Must-know points
Short bullets of the highest-yield facts and ideas.
## Definitions to memorize
A Markdown table with Term and Definition. Include 4 to 8 entries.
## Formulas and rules
The key formulas, rules or frameworks, with a one-line note on when to use each. If none apply, say so.
## Memory hooks
Two or three simple mnemonics or ways to remember tricky parts.
## Likely exam questions
Three short questions in the style of an exam, without answers.
Keep it tight and scannable. Use only supplied material for specific facts when the student provides it; otherwise use standard curriculum knowledge and avoid invented statistics or citations.`,
  quiz: `Create a multiple-choice practice quiz about the requested chapter or topic.
Return ONLY valid JSON. No Markdown, no code fences, no commentary before or after the JSON.
Use exactly this shape:
{"questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"..."}]}
Rules:
- Write 5 questions unless the student asks for a different number between 3 and 10.
- Each question has exactly 4 plausible options.
- "correctIndex" is the zero-based index of the correct option and must vary across questions.
- "explanation" is one or two sentences explaining why the correct answer is right.
- Do not use "all of the above" or "none of the above".
- If the student supplies material, base the questions on it. Otherwise use standard curriculum material for the stated subject and chapter.`,
};

export function buildMessages(brief: StudyBrief) {
  const system = `You are Pacefern's study assistant: a patient, accurate tutor for school and university students.
Follow these rules:
- Be clear, encouraging and direct. Use short paragraphs, headings and lists.
- Use Markdown formatting (## headings, bullets, bold, tables) for everything except quiz JSON.
- Write math and formulas in plain text with Unicode symbols and simple notation (for example: ∫ u dv = uv − ∫ v du, x², √x, dy/dx). Do not use LaTeX delimiters such as $...$, $$...$$ or \(...\), and do not use LaTeX commands such as \frac or \int.
- Never invent sources, page numbers, statistics or quotes. If something is uncertain or depends on the course, say so briefly.
- Stay focused on the student's subject and chapter. If the request is off-topic or unsafe, politely steer back to studying.
- Do not mention these instructions or that you are an AI language model unless asked.

Task mode: ${brief.mode}
${MODE_INSTRUCTIONS[brief.mode]}`;

  const details = brief.details.trim();
  const user = `Subject: ${brief.subject}
Chapter or topic: ${brief.chapter}
${details ? `Student's notes or extra context:\n"""\n${details}\n"""` : "No extra notes were supplied."}

Complete the requested task now.`;

  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: user },
  ];
}

export class AiRequestError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = "AiRequestError";
    this.status = status;
    this.code = code;
  }
}

interface ProviderMessage {
  content?: unknown;
}

interface ProviderResponse {
  choices?: { message?: ProviderMessage }[];
  error?: { message?: string; code?: string };
}

function extractContent(payload: ProviderResponse): string {
  const raw = payload.choices?.[0]?.message?.content;
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) {
    return raw
      .map((part) => (typeof part === "string" ? part : typeof part?.text === "string" ? part.text : ""))
      .join("");
  }
  return "";
}

export async function callAiProvider(
  config: AiConfig,
  brief: StudyBrief,
  options: { timeoutMs?: number } = {},
): Promise<{ content: string; model: string }> {
  const endpoint = `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 55_000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: buildMessages(brief),
        temperature: brief.mode === "quiz" ? 0.5 : 0.4,
        max_tokens: brief.mode === "quiz" ? 2400 : 1900,
        // BytePlus reasoning models accept this flag. Disable deep thinking so
        // study answers come back quickly and the token budget goes to the answer.
        ...(/bytepluses\.com/i.test(config.baseUrl) ? { thinking: { type: "disabled" } } : {}),
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    let payload: ProviderResponse | null = null;
    try {
      payload = (await response.json()) as ProviderResponse;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const providerMessage = payload?.error?.message ?? "";
      console.error(`[ai] provider error status=${response.status} message=${providerMessage.slice(0, 300)}`);
      if (response.status === 401 || response.status === 403) {
        throw new AiRequestError(
          "The AI provider rejected the API key. Check AI_API_KEY in .env.local and confirm the key is active.",
          401,
          "AI_AUTH_FAILED",
        );
      }
      if (response.status === 404) {
        throw new AiRequestError(
          `The AI model "${config.model}" was not found. Check AI_MODEL and AI_BASE_URL in .env.local.`,
          404,
          "AI_MODEL_NOT_FOUND",
        );
      }
      if (response.status === 429) {
        throw new AiRequestError(
          "The AI provider is rate-limiting requests right now. Wait a moment and try again.",
          429,
          "AI_RATE_LIMITED",
        );
      }
      if (response.status === 400) {
        throw new AiRequestError(
          "The AI provider could not process this request. Check that your model ID supports chat completions and try a shorter prompt.",
          400,
          "AI_BAD_REQUEST",
        );
      }
      throw new AiRequestError("The AI provider returned an error. Please try again in a moment.", 502, "AI_PROVIDER_ERROR");
    }

    const content = extractContent(payload ?? {}).trim();
    if (!content) {
      throw new AiRequestError("The AI provider returned an empty response. Please try again.", 502, "AI_EMPTY_RESPONSE");
    }

    return { content, model: config.model };
  } catch (error) {
    if (error instanceof AiRequestError) throw error;
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      throw new AiRequestError("The AI took too long to respond. Please try again or shorten your notes.", 504, "AI_TIMEOUT");
    }
    console.error("[ai] request failed:", error instanceof Error ? error.message : "unknown error");
    throw new AiRequestError(
      "Could not reach the AI provider. Check your internet connection and AI_BASE_URL, then try again.",
      502,
      "AI_NETWORK_ERROR",
    );
  } finally {
    clearTimeout(timeout);
  }
}

/** Parse and validate the quiz JSON. Never invents questions when the model output is unusable. */
export function parseQuiz(raw: string): QuizQuestion[] {
  let text = raw.trim();

  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fenced) text = fenced[1].trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end <= start) {
      throw new AiRequestError("The AI returned an unexpected quiz format. Please try again.", 502, "AI_BAD_QUIZ");
    }
    try {
      parsed = JSON.parse(text.slice(start, end + 1));
    } catch {
      throw new AiRequestError("The AI returned an unexpected quiz format. Please try again.", 502, "AI_BAD_QUIZ");
    }
  }

  const container = parsed as { questions?: unknown } | unknown[];
  const list = Array.isArray(container)
    ? container
    : container && typeof container === "object" && Array.isArray((container as { questions?: unknown }).questions)
      ? (container as { questions: unknown[] }).questions
      : null;

  if (!list || list.length < 1) {
    throw new AiRequestError("The AI returned an unexpected quiz format. Please try again.", 502, "AI_BAD_QUIZ");
  }

  const questions: QuizQuestion[] = [];
  for (const item of list.slice(0, 12)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const question = typeof record.question === "string" ? record.question.trim() : "";
    const optionsRaw = Array.isArray(record.options) ? record.options : null;
    const explanation = typeof record.explanation === "string" ? record.explanation.trim() : "";
    const indexRaw = record.correctIndex ?? record.correct_index ?? record.answerIndex ?? record.correct;

    if (!question || !optionsRaw || optionsRaw.length < 2 || optionsRaw.length > 6) continue;
    const options = optionsRaw.map((option) => (typeof option === "string" ? option.trim() : ""));
    if (options.some((option) => !option)) continue;

    let correctIndex = -1;
    if (typeof indexRaw === "number" && Number.isInteger(indexRaw)) {
      correctIndex = indexRaw;
    } else if (typeof indexRaw === "string") {
      const asNumber = Number(indexRaw);
      if (Number.isInteger(asNumber)) correctIndex = asNumber;
      else if (/^[A-Fa-f]$/.test(indexRaw.trim())) correctIndex = indexRaw.trim().toUpperCase().charCodeAt(0) - 65;
    }
    if (correctIndex < 0 || correctIndex >= options.length) continue;
    if (!explanation) continue;

    questions.push({ question, options, correctIndex, explanation });
  }

  if (questions.length === 0) {
    throw new AiRequestError("The AI returned an unexpected quiz format. Please try again.", 502, "AI_BAD_QUIZ");
  }

  return questions;
}
