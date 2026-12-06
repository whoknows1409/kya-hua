// Protects the live AI routes: per-visitor rate limits, a small answer
// cache, and helpers to stream text back. Uses Upstash Redis when it is
// configured (shared across server instances), and memory otherwise.
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

const limiters = redis
  ? {
      minute: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(15, "1 m"), prefix: "kyahua:m" }),
      day: new Ratelimit({ redis, limiter: Ratelimit.fixedWindow(300, "1 d"), prefix: "kyahua:d" }),
    }
  : null;

// in-memory fallback: 15 requests a minute per visitor
const hits = new Map<string, number[]>();
function memoryLimit(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length <= 15;
}

export function visitorKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "local";
}

export async function allowed(req: Request): Promise<boolean> {
  const key = visitorKey(req);
  if (!limiters) return memoryLimit(key);
  try {
    const [m, d] = await Promise.all([limiters.minute.limit(key), limiters.day.limit(key)]);
    return m.success && d.success;
  } catch {
    return memoryLimit(key); // Redis down: don't take the app down with it
  }
}

// ------------------------------------------------------------------ cache
const memory = new Map<string, string>();
const TTL_SECONDS = 60 * 60 * 24 * 7;

export async function cacheGet(key: string): Promise<string | null> {
  if (memory.has(key)) return memory.get(key)!;
  if (!redis) return null;
  try {
    return await redis.get<string>(`kyahua:c:${key}`);
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: string): Promise<void> {
  memory.set(key, value);
  if (memory.size > 2000) memory.delete(memory.keys().next().value!);
  if (!redis) return;
  try {
    await redis.set(`kyahua:c:${key}`, value, { ex: TTL_SECONDS });
  } catch {}
}

// --------------------------------------------------------------- responses
const TEXT_HEADERS = { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };

export function textResponse(text: string, status = 200): Response {
  return new Response(text, { status, headers: TEXT_HEADERS });
}

export function errorResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), { status, headers: { "content-type": "application/json" } });
}

/** Streams generated text to the client and caches the full answer once it completes. */
export function streamResponse(chunks: AsyncGenerator<string>, cacheKey?: string): Response {
  const encoder = new TextEncoder();
  let full = "";
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await chunks.next();
        if (done) {
          controller.close();
          if (cacheKey && full.trim()) await cacheSet(cacheKey, full);
          return;
        }
        full += value;
        controller.enqueue(encoder.encode(value));
      } catch (err) {
        controller.error(err);
      }
    },
    async cancel() {
      await chunks.return(undefined);
    },
  });
  return new Response(stream, { headers: TEXT_HEADERS });
}
