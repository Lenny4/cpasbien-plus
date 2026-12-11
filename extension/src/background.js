/*
 * Background script: finds a trailer on YouTube for a film.
 * Content scripts cannot read youtube.com (cross-origin), the extension can
 * thanks to its host permission. No API key: the public results page contains
 * the video ids. Only the search query (title + year) is sent, without cookies.
 */
"use strict";
const ext = globalThis.browser || globalThis.chrome;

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

ext.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== "cpbx:trailer" || typeof msg.query !== "string") return false;
  findTrailer(msg.query.slice(0, 200)).then(sendResponse, (e) => sendResponse({ error: String((e && e.message) || e) }));
  return true; // async response
});
