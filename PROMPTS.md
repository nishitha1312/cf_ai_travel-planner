# PROMPTS.md — AI Prompts Used in Development

This file documents the AI-assisted portions of this project, per the assignment requirements.

---

## 1. Project Architecture Design

**Tool:** Claude (Anthropic)

**Prompt:**
> I'm applying for a Cloudflare Software Engineering Internship. The optional assignment asks me to build an AI-powered application using: an LLM (Llama 3.3 on Workers AI), Workflow/coordination (Workers or Durable Objects), User input via chat or voice (Pages or Realtime), and Memory or state. I have 1-2 days and no prior Cloudflare experience. Design a full project that hits all 4 requirements, is demonstrable, and showcases systems-level thinking relevant to Cloudflare's infrastructure work.

**Output used:** The overall architecture decision — using Durable Objects for per-session memory (rather than KV, which has eventual consistency), routing pattern from Worker to DO, and the travel planner concept as a domain that naturally exercises all 4 components.

---

## 2. Durable Object Session Design

**Tool:** Claude (Anthropic)

**Prompt:**
> Write a Cloudflare Durable Object class called TravelSession that: stores conversation history (capped at 20 messages), calls Workers AI with the @cf/meta/llama-3.3-70b-instruct-fp8-fast model, extracts user preferences (budget, travel style, dietary, interests) via keyword matching and persists them to durable storage, and exposes internal fetch routes for /chat, /history, and /reset. Use ES modules format.

**Output used:** The `TravelSession` class structure, `extractPreferences()` method, and storage.put/get pattern. Modified the system prompt content, added Date context injection, and adjusted history truncation logic.

---

## 3. Worker Routing Layer

**Tool:** Claude (Anthropic)

**Prompt:**
> Write the main Cloudflare Worker entry point (src/index.js) that: re-exports the TravelSession Durable Object, routes /api/* requests to the correct DO method by constructing an internal Request, manages session IDs via cookies (UUID, 24hr expiry), handles CORS for all routes, and falls back to env.ASSETS.fetch(request) for everything else.

**Output used:** The cookie-based session ID pattern and DO stub creation via `idFromName()`. Hand-wrote the `/api/suggestions` static response and error handling.

---

## 4. Frontend Chat UI

**Tool:** Claude (Anthropic)

**Prompt:**
> Build a single-file HTML/CSS/JS chat interface for an AI travel planner called "Wandr". Design requirements: editorial/magazine aesthetic using Playfair Display + DM Sans fonts, terracotta and sand color palette, two-column layout (sidebar with suggestions + preferences panel, main chat area), animated typing indicator, auto-resize textarea, markdown-like formatting for AI responses (bold, italic, headers), preference display that updates live as the AI detects travel preferences. No frameworks, no build step, vanilla JS only.

**Output used:** The overall layout, CSS custom properties/color palette, and typing animation. Manually wrote the `formatMessage()` function, suggestion chip click handler, and preference update logic.

---

## 5. System Prompt for Travel AI

**Tool:** Claude (Anthropic)

**Prompt:**
> Write a system prompt for an AI travel planner that: establishes a friendly/knowledgeable persona, instructs the model to give specific and practical recommendations (costs, best times to visit, must-see spots), tells it to remember accumulated user preferences injected as JSON, formats multi-day itineraries with Day 1/Day 2 structure, and includes the current date.

**Output used:** The base structure. Added the dynamic `prefSummary` injection and date formatting.

---

## 6. wrangler.toml Configuration

**Tool:** Claude (Anthropic) + Cloudflare Docs

**Prompt:**
> Write a wrangler.toml for a Cloudflare Worker project that uses: Durable Objects (class TravelSession, migration tag v1), Workers AI binding named AI, static assets from ./public directory, nodejs_compat flag, and compatibility_date 2024-09-23.

**Output used:** The configuration structure. Verified all binding names against Cloudflare's documentation.

---

## Human Contributions (Not AI-generated)

- System prompt content refinement and travel-specific persona tuning
- Preference extraction keyword lists (specific travel-domain terms)
- API route naming and REST design decisions
- README documentation and architecture diagrams
- Debugging DO fetch request construction (the `https://do-internal` placeholder URL pattern)
- Color palette and aesthetic direction choices
- Testing and validation of all components end-to-end
