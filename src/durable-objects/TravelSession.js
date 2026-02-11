/**
 * TravelSession Durable Object
 * Provides persistent memory per user session — stores conversation history
 * and extracted travel preferences across requests.
 */
export class TravelSession {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.storage = state.storage;
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/chat") {
      return this.handleChat(request);
    }

    if (request.method === "GET" && url.pathname === "/history") {
      return this.getHistory();
    }

    if (request.method === "DELETE" && url.pathname === "/reset") {
      return this.resetSession();
    }

    return new Response("Not found", { status: 404 });
  }

  async handleChat(request) {
    const { userMessage } = await request.json();

    // Load existing conversation history from durable storage
    let history = (await this.storage.get("history")) || [];
    let preferences = (await this.storage.get("preferences")) || {};

    // Append new user message
    history.push({ role: "user", content: userMessage });

    // Build system prompt with accumulated preferences context
    const prefSummary =
      Object.keys(preferences).length > 0
        ? `\n\nKnown user preferences: ${JSON.stringify(preferences)}`
        : "";

    const systemPrompt = `You are a friendly and knowledgeable AI travel planner assistant. 
Your job is to help users plan amazing trips by suggesting destinations, itineraries, hotels, activities, and local tips.

Be conversational, enthusiastic, and specific. When recommending places, include practical details like best time to visit, approximate costs, and must-see spots.

As you learn about the user's preferences (budget, travel style, interests, dietary needs, etc.), remember them for future suggestions.

When generating an itinerary, format it clearly with Day 1, Day 2, etc.
${prefSummary}

Current date context: ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`;

    // Call Llama 3.3 via Workers AI
    const aiResponse = await this.env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      system: systemPrompt,
      messages: history,
      max_tokens: 1024,
    });

    const assistantMessage = aiResponse.response;

    // Append assistant response to history
    history.push({ role: "assistant", content: assistantMessage });

    // Keep history bounded to last 20 messages to avoid token bloat
    if (history.length > 20) {
      history = history.slice(history.length - 20);
    }

    // Extract and persist any detected preferences from the conversation
    preferences = await this.extractPreferences(userMessage, preferences);

    // Persist updated state
    await this.storage.put("history", history);
    await this.storage.put("preferences", preferences);
    await this.storage.put("lastActive", Date.now());

    return new Response(
      JSON.stringify({
        response: assistantMessage,
        preferences,
        messageCount: history.length,
      }),
      {
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  async extractPreferences(userMessage, existingPrefs) {
    // Simple keyword extraction for common travel preferences
    const msg = userMessage.toLowerCase();

    const budgetMatches = msg.match(/budget[:\s]+(\$?[\d,]+)|(\$[\d,]+)\s*budget|(cheap|luxury|mid-range|backpacker)/);
    if (budgetMatches) {
      existingPrefs.budget = budgetMatches[0];
    }

    if (msg.includes("vegetarian") || msg.includes("vegan")) {
      existingPrefs.dietary = msg.includes("vegan") ? "vegan" : "vegetarian";
    }

    if (msg.includes("family") || msg.includes("kids") || msg.includes("children")) {
      existingPrefs.travelStyle = "family";
    } else if (msg.includes("honeymoon") || msg.includes("romantic") || msg.includes("couple")) {
      existingPrefs.travelStyle = "romantic";
    } else if (msg.includes("solo") || msg.includes("alone") || msg.includes("by myself")) {
      existingPrefs.travelStyle = "solo";
    }

    if (msg.includes("adventure") || msg.includes("hiking") || msg.includes("trekking")) {
      existingPrefs.interests = existingPrefs.interests || [];
      if (!existingPrefs.interests.includes("adventure")) existingPrefs.interests.push("adventure");
    }
    if (msg.includes("beach") || msg.includes("ocean") || msg.includes("sea")) {
      existingPrefs.interests = existingPrefs.interests || [];
      if (!existingPrefs.interests.includes("beach")) existingPrefs.interests.push("beach");
    }
    if (msg.includes("culture") || msg.includes("museum") || msg.includes("history")) {
      existingPrefs.interests = existingPrefs.interests || [];
      if (!existingPrefs.interests.includes("culture")) existingPrefs.interests.push("culture");
    }
    if (msg.includes("food") || msg.includes("cuisine") || msg.includes("restaurant")) {
      existingPrefs.interests = existingPrefs.interests || [];
      if (!existingPrefs.interests.includes("food")) existingPrefs.interests.push("food");
    }

    return existingPrefs;
  }

  async getHistory() {
    const history = (await this.storage.get("history")) || [];
    const preferences = (await this.storage.get("preferences")) || {};
    return new Response(JSON.stringify({ history, preferences }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  async resetSession() {
    await this.storage.delete("history");
    await this.storage.delete("preferences");
    return new Response(JSON.stringify({ success: true, message: "Session reset" }), {
      headers: { "Content-Type": "application/json" },
    });
  }
}
