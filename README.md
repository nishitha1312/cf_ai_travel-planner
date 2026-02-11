# ✈️ cf_ai_travel-planner

> An AI-powered travel planning assistant built entirely on Cloudflare's edge platform.

**Live Demo:** `https://cf-ai-travel-planner.<your-subdomain>.workers.dev`

---

## 🗺️ What It Does

Wandr is a conversational travel planner that helps you plan trips through natural chat. Tell it where you want to go, your budget, travel style, and interests — it generates personalized itineraries, destination recommendations, and local tips using Llama 3.3 running on Cloudflare Workers AI.

The assistant **remembers your preferences across your entire conversation** using Durable Objects, so you don't have to repeat yourself.

---

## 🏗️ Architecture

```
Browser
  │
  ▼
Cloudflare Workers (src/index.js)     ← Edge routing, session management
  │
  ├──► TravelSession Durable Object   ← Persistent memory & conversation history
  │         │
  │         └──► Workers AI           ← Llama 3.3-70B (LLM inference at the edge)
  │
  └──► Cloudflare Pages Assets        ← Static frontend (public/index.html)
```

### Cloudflare Components Used

| Component | Role |
|-----------|------|
| **Workers** | API routing, session ID management, CORS |
| **Durable Objects** (`TravelSession`) | Per-user conversation history + preference memory |
| **Workers AI** | Llama 3.3-70B-Instruct (LLM inference) |
| **Pages / Assets** | Static frontend hosting |

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- A [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier works)
- Wrangler CLI (installed via npm below)

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/cf_ai_travel-planner.git
cd cf_ai_travel-planner
npm install
```

### 2. Authenticate with Cloudflare

```bash
npx wrangler login
# This opens your browser — log in and authorize Wrangler
```

### 3. Run Locally

```bash
npm run dev
# Opens at http://localhost:8787
```

> **Note:** Workers AI calls work locally with `wrangler dev` — they route to Cloudflare's network even during local development.

### 4. Deploy to Cloudflare

```bash
npm run deploy
# Outputs your live URL: https://cf-ai-travel-planner.<subdomain>.workers.dev
```

That's it — no database setup, no server provisioning. The Durable Object migration runs automatically on first deploy.

---

## 💬 How to Use

1. Open the app in your browser
2. Type a travel question in the chat box — e.g.:
   - *"Plan a 7-day trip to Japan for two people on a $3000 budget"*
   - *"I love beaches and food — where should I go in Southeast Asia?"*
   - *"Solo backpacking route through South America for 3 weeks"*
3. Click a **Quick Start** suggestion from the sidebar to get started instantly
4. Watch your **Preferences panel** update as the AI learns about your travel style
5. Click **Start new trip** to reset your session

---

## 🧠 How Memory Works

Each user gets a unique session ID stored in a browser cookie. This ID maps to a **Durable Object instance** — a single-writer, globally consistent stateful class running at Cloudflare's edge.

The `TravelSession` Durable Object stores:
- **Full conversation history** (last 20 messages, to manage context window)
- **Extracted preferences**: budget, travel style (solo/family/romantic), dietary needs, and interests (beach, adventure, culture, food)

Preferences are extracted via lightweight keyword matching on each message and injected into the LLM system prompt on every subsequent request — so the AI always has full context.

---

## 📁 Project Structure

```
cf_ai_travel-planner/
├── src/
│   ├── index.js                        # Main Worker entry point
│   └── durable-objects/
│       └── TravelSession.js            # Stateful session + AI orchestration
├── public/
│   └── index.html                      # Frontend (single-file, no build step)
├── wrangler.toml                       # Cloudflare configuration
├── package.json
├── README.md
└── PROMPTS.md                          # AI prompts used during development
```

---

## 🔧 Configuration

`wrangler.toml` is pre-configured. Key settings:

```toml
[ai]
binding = "AI"                          # Workers AI binding

[[durable_objects.bindings]]
name = "TRAVEL_SESSION"
class_name = "TravelSession"            # Stateful session class

[assets]
directory = "./public"                  # Frontend assets
```

No environment variables or secrets needed for the base deployment.

---

## 🛠️ Local Development Tips

- `npm run dev` — starts local dev server with live reload
- `npm run tail` — streams live logs from your deployed Worker
- Durable Objects persist between requests in local dev (stored in `.wrangler/state/`)
- To reset your local session: delete cookies for `localhost:8787`

---

## 🌐 API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `POST /api/chat` | POST | Send a message, get AI response |
| `GET /api/history` | GET | Retrieve full conversation history |
| `DELETE /api/reset` | DELETE | Clear session history and preferences |
| `GET /api/suggestions` | GET | Get starter suggestion prompts |

**POST /api/chat** body:
```json
{ "userMessage": "Plan a trip to Iceland" }
```

**Response:**
```json
{
  "response": "Iceland is a breathtaking destination...",
  "preferences": { "interests": ["adventure"], "travelStyle": "solo" },
  "messageCount": 4
}
```

---

## 📝 Notes

- Session data is stored in Cloudflare's infrastructure — not on your machine
- Conversation history is capped at 20 messages to manage LLM context window size
- The frontend is a single HTML file with no build step required
- Workers AI inference runs at Cloudflare's edge — latency is typically < 2s
