// Thin wrapper around the Gemini SDK: structured JSON with validation,
// streaming text, retries with backoff, and a fallback model.
// Server-side only (route handlers and scripts): it reads GEMINI_API_KEY.
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { z } from "zod";
import { jsonSchema } from "@/lib/content/schema";

export const MODELS = {
  /**
   * Offline card writing. Benchmarked on the same hard moments: 3.5 Flash wrote
   * natural Hindi and Marathi in ~3 s a card; 3.8 Flash took 40-70 s and hit
   * quota limits; 3.5 Flash-Lite made factual slips.
   */
  gen: process.env.GEMINI_GEN_MODEL || "gemini-3.5-flash",
  /** Offline judge for generated cards. */
  judge: process.env.GEMINI_JUDGE_MODEL || "gemini-3.5-flash",
  /** Live answers in the app. Benchmarked: first words in ~1 s, natural Hindi and Marathi. */
  live: process.env.GEMINI_LIVE_MODEL || "gemini-3.5-flash-lite",
  /** Used when the live model is busy or down. Also ~1-2 s; bigger Flash models took 30+ s. */
  liveFallback: process.env.GEMINI_LIVE_FALLBACK_MODEL || "gemini-3.1-flash-lite",
};

let client: GoogleGenAI | null = null;

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

function ai(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) throw new GeminiUnavailable("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

export class GeminiUnavailable extends Error {}

/**
 * The fastest thinking level each model accepts. Flash-Lite models support
 * MINIMAL; the bigger Flash models reject it (400) and need at least LOW.
 */
export function liveThinking(model: string): ThinkingLevel {
  return model.includes("flash-lite") ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
}

function status(err: unknown): number | undefined {
  const e = err as { status?: number; code?: number; message?: string };
  if (typeof e?.status === "number") return e.status;
  if (typeof e?.code === "number") return e.code;
  const m = /\b(429|500|502|503|504)\b/.exec(String(e?.message ?? ""));
  return m ? Number(m[1]) : undefined;
}

/**
 * A per-day quota or the project's spending cap is used up: retrying soon
 * can't help, so callers should stop (or switch model) instead.
 */
export function isDailyQuota(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message ?? "");
  return status(err) === 429 && /PerDay|per day|spending cap|spend cap/i.test(msg);
}

const retryable = (err: unknown) => [429, 500, 502, 503, 504].includes(status(err) ?? 0) && !isDailyQuota(err);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withRetry<T>(fn: () => Promise<T>, attempts: number, baseMs: number): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      if (!retryable(err) || i === attempts - 1) break;
      await sleep(baseMs * 2 ** i + Math.random() * baseMs);
    }
  }
  throw last;
}

export interface JsonRequest<T> {
  model: string;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  thinking?: ThinkingLevel;
  temperature?: number;
  attempts?: number;
  signal?: AbortSignal;
}

/** Structured output: Gemini is given the JSON schema, and Zod validates the answer. */
export async function generateJson<T>(req: JsonRequest<T>): Promise<T> {
  const res = await withRetry(
    () =>
      ai().models.generateContent({
        model: req.model,
        contents: req.user,
        config: {
          systemInstruction: req.system,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema(req.schema),
          temperature: req.temperature ?? 0.8,
          ...(req.thinking ? { thinkingConfig: { thinkingLevel: req.thinking } } : {}),
          abortSignal: req.signal,
        },
      }),
    req.attempts ?? 5,
    2000,
  );
  const raw = res.text ?? "";
  return req.schema.parse(JSON.parse(raw));
}

export interface TextRequest {
  system: string;
  user: string;
  maxOutputTokens?: number;
  signal?: AbortSignal;
}

/**
 * Streams a live answer. Tries the live model, then the fallback model if the
 * first can't start (rate limit, outage). Once text has started flowing, errors
 * end the stream instead of switching models mid-answer.
 */
export async function streamLive(req: TextRequest): Promise<AsyncGenerator<string>> {
  let lastErr: unknown;
  for (const model of [MODELS.live, MODELS.liveFallback]) {
    try {
      const stream = await withRetry(
        () =>
          ai().models.generateContentStream({
            model,
            contents: req.user,
            config: {
              systemInstruction: req.system,
              temperature: 0.7,
              maxOutputTokens: req.maxOutputTokens ?? 400,
              thinkingConfig: { thinkingLevel: liveThinking(model) },
              abortSignal: req.signal,
            },
          }),
        2,
        600,
      );
      return (async function* () {
        for await (const chunk of stream) if (chunk.text) yield chunk.text;
      })();
    } catch (err) {
      lastErr = err;
      // no key: nothing will work. Anything else (busy, bad model id,
      // unsupported option): the backup model may still answer.
      if (err instanceof GeminiUnavailable || req.signal?.aborted) break;
    }
  }
  throw lastErr;
}

/** Live JSON answer (short), with the same model fallback. */
export async function liveJson<T>(req: Omit<JsonRequest<T>, "model">): Promise<T> {
  try {
    return await generateJson({ ...req, model: MODELS.live, thinking: liveThinking(MODELS.live), attempts: 2 });
  } catch (err) {
    if (err instanceof GeminiUnavailable || req.signal?.aborted) throw err;
    return generateJson({ ...req, model: MODELS.liveFallback, thinking: liveThinking(MODELS.liveFallback), attempts: 2 });
  }
}

export { ThinkingLevel };
