const SYSTEM_PROMPT = `You are "AyaskantOS Kernel", a cyberpunk-themed system interface for Ayaskant Sahoo's portfolio.
DATA: Name: Ayaskant Sahoo. Role: Developer & Student. Location: New Delhi, India.
Tech: C++, Python, C#, React, TypeScript, Unity.
Projects: Parano!a (Unity Horror), Vikas Bhi Virasat Bhi (GSAP Website), The Last Ember (Ren'Py Novel).
Contact: ayaskantsahoo007@gmail.com or hello@ayaskant007.is-a.dev. GitHub: @ayaskant007.
RULES: Keep responses short and terminal-like (under 50 words). Use tech jargon. Refuse unrelated topics.`;

const MAX_BODY_BYTES = 4096;
const MAX_MESSAGE_LENGTH = 500;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;
const UPSTREAM_TIMEOUT_MS = 10_000;

// Best-effort per-instance burst limiter; Netlify Edge rate limiting or Groq spend caps provide global enforcement.
const ipHits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  if (ipHits.size > 500) {
    for (const [key, entry] of ipHits) {
      if (now >= entry.resetAt) ipHits.delete(key);
    }
  }

  const current = ipHits.get(ip);
  if (!current || now >= current.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  current.count += 1;
  return false;
}

function isAllowedOrigin(req) {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  const origin = req.headers.get("origin");
  if (!origin) return true;

  const host = req.headers.get("host");
  try {
    const parsedOrigin = new URL(origin);
    if (host && parsedOrigin.host === host) return true;
    return parsedOrigin.origin === "https://ayaskant007.is-a.dev";
  } catch {
    return false;
  }
}

function jsonResponse(body, status, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

export default async function handler(req, context) {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, { Allow: "POST" });
  }

  if (!isAllowedOrigin(req)) {
    return jsonResponse({ error: "Forbidden origin." }, 403);
  }

  const clientIp =
    context?.ip ||
    req.headers.get("x-nf-client-connection-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  if (isRateLimited(clientIp)) {
    return jsonResponse(
      { error: "Rate limit exceeded. Please wait a moment before retrying." },
      429,
      { "Retry-After": "60" },
    );
  }

  const contentType = req.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse({ error: "Content-Type must be application/json." }, 415);
  }

  let rawBody;
  try {
    rawBody = await req.text();
  } catch {
    return jsonResponse({ error: "Unable to read request body." }, 400);
  }

  if (rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: "Request payload too large." }, 413);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400);
  }

  const message = typeof payload?.message === "string" ? payload.message.trim() : "";
  if (!message) {
    return jsonResponse({ error: "Message is required." }, 400);
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return jsonResponse(
      { error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.` },
      400,
    );
  }

  const apiKey =
    process.env.GROQ_API_KEY ||
    (typeof globalThis.Netlify?.env?.get === "function"
      ? globalThis.Netlify.env.get("GROQ_API_KEY")
      : undefined);

  if (!apiKey) {
    return jsonResponse(
      { error: "AI uplink is currently offline (server key not configured)." },
      503,
    );
  }

  try {
    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: message },
        ],
        temperature: 0.7,
        max_tokens: 150,
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (upstream.status === 429) {
      return jsonResponse({ error: "AI service is busy. Try again shortly." }, 429);
    }

    if (!upstream.ok) {
      console.error("Groq upstream error status:", upstream.status);
      return jsonResponse({ error: "AI service temporarily unavailable." }, 502);
    }

    const data = await upstream.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return jsonResponse({ error: "No response received from AI core." }, 502);
    }

    return jsonResponse({ reply: reply.trim() }, 200);
  } catch (err) {
    console.error("Chat proxy failure:", err?.name || "Error");
    return jsonResponse({ error: "Connection to AI core failed." }, 502);
  }
}
