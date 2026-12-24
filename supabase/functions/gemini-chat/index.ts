import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { CV } from "./cv.ts";
import { createHandler, type InboxEntry } from "./handler.ts";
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

// Calls a database function (supabase/migrations/). Both variables are injected
// by Supabase; the key never leaves this function.
async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`${name} ${res.status}: ${await res.text()}`);
  return await res.json();
}

async function takeHit(ip: string): Promise<number> {
  const wait = await rpc("take_chat_hit", {
    p_ip: ip,
    p_max: RATE_MAX,
    p_window_seconds: RATE_WINDOW_MS / 1000,
  });
  if (typeof wait !== "number") throw new Error("take_chat_hit: not a number");
  return wait;
}

async function saveInbox(entry: InboxEntry): Promise<boolean> {
  const { kind, body, ...from } = entry;
  const saved = await rpc("add_chat_inbox", {
    p_kind: kind,
    p_body: body,
    ...("name" in from ? { p_name: from.name, p_email: from.email } : {}),
  });
  return saved === true;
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
    saveInbox,
  }),
);
