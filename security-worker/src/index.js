const ALLOWED_ORIGINS = new Set([
  "https://alimiranerr-arch.github.io"
]);
const EXPECTED_HOSTNAMES = new Set([
  "alimiranerr-arch.github.io"
]);

function reply(data, status, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return new Response(JSON.stringify(data), { status, headers });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (!ALLOWED_ORIGINS.has(origin)) {
      return reply({ ok: false, error: "origin_not_allowed" }, 403, "");
    }

    const url = new URL(request.url);
    if (url.pathname !== "/verify" || !["POST", "OPTIONS"].includes(request.method)) {
      return reply({ ok: false, error: "not_found" }, 404, origin);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    if (!env.TURNSTILE_SECRET_KEY) {
      return reply({ ok: false, error: "security_service_not_configured" }, 503, origin);
    }

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 8192) return reply({ ok: false, error: "request_too_large" }, 413, origin);
      body = JSON.parse(raw);
    } catch {
      return reply({ ok: false, error: "invalid_json" }, 400, origin);
    }

    const token = typeof body?.token === "string" ? body.token.trim() : "";
    if (!token || token.length > 2048) {
      return reply({ ok: false, error: "missing_or_invalid_token" }, 400, origin);
    }

    const form = new URLSearchParams();
    form.set("secret", env.TURNSTILE_SECRET_KEY);
    form.set("response", token);
    const remoteIp = request.headers.get("CF-Connecting-IP");
    if (remoteIp) form.set("remoteip", remoteIp);

    try {
      const upstream = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString()
      });
      if (!upstream.ok) {
        return reply({ ok: false, error: "verification_upstream_error" }, 502, origin);
      }
      const result = await upstream.json();
      const hostname = String(result?.hostname || "").toLowerCase();
      const valid = result?.success === true && EXPECTED_HOSTNAMES.has(hostname);
      if (!valid) {
        return reply({
          ok: false,
          error: "verification_failed",
          codes: Array.isArray(result?.["error-codes"]) ? result["error-codes"].slice(0, 5) : []
        }, 403, origin);
      }
      return reply({ ok: true, hostname }, 200, origin);
    } catch {
      return reply({ ok: false, error: "verification_unavailable" }, 502, origin);
    }
  }
};
