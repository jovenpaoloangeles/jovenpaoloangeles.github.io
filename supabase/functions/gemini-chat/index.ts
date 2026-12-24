import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { CV } from "./cv.ts";
import { createHandler } from "./handler.ts";
import { KNOWLEDGE } from "./knowledge.ts";

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

// Comma-separated allowlist. Local dev opts in by setting ALLOWED_ORIGINS to
// its dev-server origins (e.g. the vite dev/preview ports on 127.0.0.1).
const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://jovenpaoloangeles.github.io")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const RATE_MAX = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000;

// Shared limit in Postgres (supabase/migrations/*_chat_rate_limit.sql). Both
// variables are injected by Supabase; the key never leaves this function.
async function takeHit(ip: string): Promise<number> {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const res = await fetch(
    `${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/take_chat_hit`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        p_ip: ip,
        p_max: RATE_MAX,
        p_window_seconds: RATE_WINDOW_MS / 1000,
      }),
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!res.ok) throw new Error(`take_chat_hit ${res.status}: ${await res.text()}`);
  const wait = await res.json();
  if (typeof wait !== "number") throw new Error("take_chat_hit: not a number");
  return wait;
}

Deno.serve(
  createHandler({
    apiKey: GEMINI_API_KEY,
    knowledge: `# Joven's website\n\n${KNOWLEDGE}\n\n# Joven's CV\n${CV}`,
    geminiUrl: GEMINI_URL,
    rateMax: RATE_MAX,
    rateWindowMs: RATE_WINDOW_MS,
    allowedOrigins: ALLOWED_ORIGINS,
    takeHit,
  }),
);
