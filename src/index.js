import { TravelSession } from "./durable-objects/TravelSession.js";

// Re-export the Durable Object class (required by Cloudflare)
export { TravelSession };

/**
 * Main Worker — routes API requests to the TravelSession Durable Object
 * and serves the static frontend from Cloudflare Pages assets.
 *
 * Architecture:
 *   Browser → Worker (edge routing) → Durable Object (stateful AI session)
 *                                   ↘ Workers AI (Llama 3.3)
 */
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      return corsResponse(null, 204);
    }

    // API routes — forward to Durable Object
    if (url.pathname.startsWith("/api/")) {
      return handleAPI(request, env, url);
    }

    // All other routes → serve static frontend
    return env.ASSETS.fetch(request);
  },
};

async function handleAPI(request, env, url) {
  // Extract session ID from cookie or generate a new one
  const cookieHeader = request.headers.get("Cookie") || "";
  const sessionMatch = cookieHeader.match(/session_id=([^;]+)/);
  let sessionId = sessionMatch ? sessionMatch[1] : null;
  const isNewSession = !sessionId;

  if (!sessionId) {
    sessionId = crypto.randomUUID();
  }

  // Get (or create) the Durable Object instance for this session
  const sessionStub = env.TRAVEL_SESSION.get(
    env.TRAVEL_SESSION.idFromName(sessionId)
  );

  // Map API routes to Durable Object internal routes
  let doPath;
  if (url.pathname === "/api/chat" && request.method === "POST") {
    doPath = "/chat";
  } else if (url.pathname === "/api/history" && request.method === "GET") {
    doPath = "/history";
  } else if (url.pathname === "/api/reset" && request.method === "DELETE") {
    doPath = "/reset";
  } else if (url.pathname === "/api/suggestions" && request.method === "GET") {
    // Return starter suggestions — no DO call needed
    return corsResponse(
      JSON.stringify({
        suggestions: [
          "Plan a 7-day trip to Japan for two people who love food and culture 🍜",
          "I have $2000 for a beach vacation — where should I go? 🏖️",
          "Solo backpacking route through Southeast Asia for 3 weeks 🎒",
          "Family-friendly European cities for a 10-day trip with young kids 👨‍👩‍👧",
          "Romantic honeymoon destinations with adventure activities 💑",
          "Best places to visit in South America in December 🌎",
        ],
      }),
      200,
      isNewSession ? sessionId : null
    );
  } else {
    return corsResponse(JSON.stringify({ error: "Not found" }), 404);
  }

  // Forward request to the Durable Object
  const doRequest = new Request(`https://do-internal${doPath}`, {
    method: request.method,
    headers: request.headers,
    body: request.method !== "GET" ? request.body : undefined,
  });

  const doResponse = await sessionStub.fetch(doRequest);
  const data = await doResponse.text();

  return corsResponse(data, doResponse.status, isNewSession ? sessionId : null);
}

function corsResponse(body, status = 200, newSessionId = null) {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  // Set session cookie if this is a new session
  if (newSessionId) {
    headers["Set-Cookie"] =
      `session_id=${newSessionId}; Path=/; Max-Age=86400; SameSite=Lax`;
  }

  return new Response(body, { status, headers });
}
