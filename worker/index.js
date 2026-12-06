// SKY Corporate Services website Worker.
//
// Every request is served from the static site, except POST /api/sky-bot,
// which answers SKY Bot chat messages with Claude and streams the reply back
// as plain text.
//
// The bot's widget falls back to its built-in page search whenever this
// endpoint answers with an error status, so the site keeps working if the
// ANTHROPIC_API_KEY secret is missing, the visitor is rate limited, or the
// API is unavailable.

import Anthropic from "@anthropic-ai/sdk";
import KB from "./kb.json";
import { buildSystemPrompt } from "./system-prompt.js";

const MODEL = "claude-opus-5-5";
const SYSTEM_PROMPT = buildSystemPrompt(KB);

const MAX_BODY_BYTES = 24_000;
const MAX_MESSAGES = 24; // what the widget may send
const KEEP_MESSAGES = 12; // what we pass on to Claude
const MAX_MESSAGE_CHARS = 1_500;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/sky-bot") return handleBot(request, env, ctx, url);
    return env.ASSETS.fetch(request);
  },
};

function json(status, body, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extra,
    },
  });
}

async function handleBot(request, env, ctx, url) {
  if (request.method !== "POST") {
    return json(405, { error: "method_not_allowed" }, { allow: "POST" });
  }

  // Only the site's own pages may use the bot.
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return json(403, { error: "forbidden" });

  if (!env.ANTHROPIC_API_KEY) return json(503, { error: "not_configured" });

  if (env.SKY_BOT_LIMITER) {
    const key = request.headers.get("cf-connecting-ip") || "unknown";
    const { success } = await env.SKY_BOT_LIMITER.limit({ key });
    if (!success) return json(429, { error: "rate_limited" });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { error: "too_large" });

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "bad_request" });
  }

  const messages = cleanMessages(body && body.messages);
  if (!messages) return json(400, { error: "bad_request" });

  const page = cleanPage(body.page);
  if (page) {
    messages.push({ role: "system", content: `The visitor is viewing ${page}.` });
  }

  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    maxRetries: 1,
    timeout: 30_000,
  });

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 4096,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
    ],
    messages,
  });

  // Wait for the first event so a failed request (bad key, overload) becomes
  // an error status the widget can fall back on, rather than a broken stream.
  const events = stream[Symbol.asyncIterator]();
  let first;
  try {
    first = await events.next();
  } catch (err) {
    return apiErrorResponse(err);
  }

  const encoder = new TextEncoder();
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();

  const pump = (async () => {
    let wroteText = false;
    const write = (text) => {
      wroteText = true;
      return writer.write(encoder.encode(text));
    };
    try {
      let step = first;
      while (!step.done) {
        const event = step.value;
        // A server-side fallback continues on this same stream, so text
        // deltas are simply passed through whichever model sends them.
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          await write(event.delta.text);
        }
        step = await events.next();
      }

      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal") {
        await write(
          (wroteText ? "\n\n" : "") +
            "Sorry, I can't help with that one. For anything about setting up or running a business in the UAE, just ask, or [chat with the SKY team on WhatsApp](https://wa.me/971558353283).",
        );
      } else if (message.stop_reason === "max_tokens") {
        await write("…");
      } else if (!wroteText) {
        await write(
          "Sorry, I didn't catch that. Could you rephrase, or [chat with the SKY team on WhatsApp](https://wa.me/971558353283)?",
        );
      }

      const u = message.usage;
      console.log(
        JSON.stringify({
          event: "sky_bot_reply",
          model: message.model,
          stop_reason: message.stop_reason,
          input_tokens: u.input_tokens,
          cache_read_input_tokens: u.cache_read_input_tokens,
          cache_creation_input_tokens: u.cache_creation_input_tokens,
          output_tokens: u.output_tokens,
        }),
      );
    } catch (err) {
      console.error("sky_bot stream error", describeError(err));
      try {
        await write(
          (wroteText ? "\n\n" : "") +
            "Sorry, my connection dropped. Please try again, or [chat with the SKY team on WhatsApp](https://wa.me/971558353283).",
        );
      } catch {
        // The visitor has gone; nothing left to tell them.
      }
    } finally {
      try {
        await writer.close();
      } catch {
        // Already closed or aborted by the visitor leaving.
      }
    }
  })();
  ctx.waitUntil(pump);

  return new Response(readable, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

// Keep the last KEEP_MESSAGES turns of a well-formed conversation: plain text,
// alternating roles, starting and ending with the visitor. Returns null when
// the input can't be used.
function cleanMessages(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_MESSAGES) return null;

  const out = [];
  for (const m of input) {
    if (!m || (m.role !== "user" && m.role !== "assistant")) return null;
    if (typeof m.content !== "string") return null;
    const content = m.content.trim().slice(0, MAX_MESSAGE_CHARS);
    if (!content) continue;
    const prev = out[out.length - 1];
    if (prev && prev.role === m.role) {
      prev.content += "\n\n" + content; // merge, so roles still alternate
    } else {
      out.push({ role: m.role, content });
    }
  }

  let kept = out.slice(-KEEP_MESSAGES);
  while (kept.length && kept[0].role !== "user") kept = kept.slice(1);
  if (!kept.length || kept[kept.length - 1].role !== "user") return null;
  return kept;
}

// The page the widget says the visitor is on: a short site path, or nothing.
function cleanPage(page) {
  if (!page || typeof page !== "object") return "";
  const path = typeof page.path === "string" ? page.path : "";
  if (!/^\/[A-Za-z0-9._\-\/]{0,120}$/.test(path)) return "";
  const title =
    typeof page.title === "string"
      ? page.title.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120)
      : "";
  return title ? `${path} ("${title}")` : path;
}

function describeError(err) {
  if (err instanceof Anthropic.APIError) {
    return { status: err.status, type: err.error?.error?.type, request_id: err.requestID };
  }
  return { message: String(err && err.message ? err.message : err) };
}

function apiErrorResponse(err) {
  console.error("sky_bot request failed", describeError(err));
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return json(503, { error: "not_configured" });
  }
  if (err instanceof Anthropic.RateLimitError) return json(503, { error: "busy" });
  return json(502, { error: "upstream_error" });
}
