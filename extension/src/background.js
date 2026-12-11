/*
 * Background script.
 *
 * - Finds a trailer on YouTube for a film. Content scripts cannot read
 *   youtube.com (cross-origin), the extension can thanks to its host
 *   permission. No API key: the public results page contains the video ids.
 *   Only the search query (title + year) is sent, without cookies.
 * - "Découvrir": runs the SPARQL queries on Wikidata (free, no key; sent from
 *   here so that the site's address is not sent along) and asks Chrome's
 *   built-in model (Gemini Nano, runs on the computer) to understand the
 *   user's sentence, when it is available.
 */
"use strict";
const ext = globalThis.browser || globalThis.chrome;
// Chrome service worker: load the shared logic (Firefox lists it in manifest.json).
if (!globalThis.CPBX_Discover && typeof importScripts === "function") {
  try {
    importScripts("discover-core.js");
  } catch (e) {
    /* "Découvrir" keeps working with keywords only */
  }
}

async function findTrailer(query) {
  const url = "https://www.youtube.com/results?hl=fr&gl=FR&search_query=" + encodeURIComponent(query);
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const html = await res.text();
  const re = /"videoRenderer":\{"videoId":"([\w-]{11})"/g;
  let m;
  while ((m = re.exec(html))) {
    const seg = html.slice(m.index, m.index + 4000);
    const t = seg.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/);
    let title = "";
    try {
      title = t ? JSON.parse('"' + t[1] + '"') : "";
    } catch (e) {
      /* ignore */
    }
    return { videoId: m[1], title };
  }
  return { videoId: null, title: "" };
}

/* ---------------- Wikidata ---------------- */
async function sparql(query, attempt = 0) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  try {
    const res = await fetch("https://query.wikidata.org/sparql", {
      method: "POST",
      credentials: "omit",
      headers: { Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ query }),
      signal: ctrl.signal,
    });
    if ((res.status === 429 || res.status >= 500) && attempt < 1) {
      // Busy or rate limited: one more try a bit later.
      const wait = Math.min(10, parseInt(res.headers.get("Retry-After") || "3", 10) || 3) * 1000;
      await new Promise((r) => setTimeout(r, wait));
      return sparql(query, attempt + 1);
    }
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
      throw new Error(res.status === 429 ? "Wikidata est surchargé, réessayez dans une minute." : "Wikidata a répondu " + res.status + (detail ? " (" + detail + ")" : ""));
    }
    const json = await res.json();
    return json.results.bindings;
  } catch (e) {
    if (e && e.name === "AbortError") throw new Error("Wikidata met trop de temps à répondre.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- Built-in AI (Chrome 138+, Gemini Nano) ---------------- */
const AI_OPTIONS = {
  expectedInputs: [{ type: "text", languages: ["fr", "en"] }],
  expectedOutputs: [{ type: "text", languages: ["fr"] }],
};
let aiBase = null; // Promise<session> with the system prompt, cloned for each question

async function aiStatus() {
  if (typeof LanguageModel === "undefined") return "unsupported";
  try {
    return await LanguageModel.availability(AI_OPTIONS);
  } catch (e) {
    return "unavailable";
  }
}

async function aiParse(text) {
  const D = globalThis.CPBX_Discover;
  const status = await aiStatus();
  if (status !== "available" || !D) return { status };
  if (!aiBase) {
    aiBase = LanguageModel.create({ ...AI_OPTIONS, initialPrompts: [{ role: "system", content: D.aiSystemPrompt() }] });
    aiBase.catch(() => (aiBase = null));
  }
  const session = await (await aiBase).clone();
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 20000));
  try {
    const answer = await Promise.race([session.prompt(text.slice(0, 300), { responseConstraint: D.INTENT_SCHEMA }), timeout]);
    return { status, intent: JSON.parse(answer) };
  } finally {
    session.destroy();
  }
}

ext.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== "string") return false;
  let job = null;
  if (msg.type === "cpbx:trailer" && typeof msg.query === "string") job = findTrailer(msg.query.slice(0, 200));
  else if (msg.type === "cpbx:sparql" && typeof msg.query === "string" && msg.query.length < 20000) job = sparql(msg.query).then((bindings) => ({ bindings }));
  else if (msg.type === "cpbx:ai-status") job = aiStatus().then((status) => ({ status }));
  else if (msg.type === "cpbx:ai" && typeof msg.text === "string") job = aiParse(msg.text);
  if (!job) return false;
  job.then(sendResponse, (e) => sendResponse({ error: String((e && e.message) || e) }));
  return true; // async response
});
