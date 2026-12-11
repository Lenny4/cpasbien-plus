"use strict";
const ext = globalThis.browser || globalThis.chrome;

// Keep in sync with DEFAULTS in src/content.js
const DEFAULTS = {
  enabled: true,
  grouping: true,
  posters: true,
  infiniteScroll: true,
  hideAds: true,
  hideSidebar: false,
  escapeWrapper: true,
  blockPopups: true,
  searchMore: true,
  trailers: true,
  trailerAutoplay: true,
  discover: true,
  aiLocal: true,
  theme: "dark",
  cardSize: "m",
};

const form = document.getElementById("settings");
const saved = document.getElementById("saved");
const cacheInfo = document.getElementById("cache-info");

async function load() {
  const { settings } = await ext.storage.local.get("settings");
  const s = Object.assign({}, DEFAULTS, settings || {});
  for (const el of form.elements) {
    if (!el.name || !(el.name in s)) continue;
    if (el.type === "checkbox") el.checked = !!s[el.name];
    else el.value = s[el.name];
  }
  refreshCacheInfo();
}

async function save() {
  const s = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    s[el.name] = el.type === "checkbox" ? el.checked : el.value;
  }
  await ext.storage.local.set({ settings: s });
  saved.textContent = "Enregistré — rechargez la page Cpasbien pour appliquer.";
}

async function cacheKeys() {
  const all = await ext.storage.local.get(null);
  return Object.keys(all).filter((k) => /^[dgtw]:/.test(k));
}

async function refreshCacheInfo() {
  const keys = await cacheKeys();
  const n = keys.filter((k) => k.startsWith("d:")).length;
  cacheInfo.textContent = n ? `${n} fiche${n > 1 ? "s" : ""} en cache` : "Cache vide";
}

document.getElementById("clear-cache").addEventListener("click", async () => {
  await ext.storage.local.remove(await cacheKeys());
  refreshCacheInfo();
  saved.textContent = "Cache vidé.";
});

form.addEventListener("change", () => {
  save();
  refreshAi();
});
load().then(refreshAi);

/* ---------- Chrome's built-in AI (Gemini Nano) ---------- */
// Used by the "Découvrir" panel to understand sentences. Chrome downloads the
// model once (several GB); that needs a click, which is why it is done here.
const AI_OPTIONS = {
  expectedInputs: [{ type: "text", languages: ["fr", "en"] }],
  expectedOutputs: [{ type: "text", languages: ["fr"] }],
};
const aiBox = document.getElementById("ai-box");
const aiInfo = document.getElementById("ai-info");
const aiInstall = document.getElementById("ai-install");
const aiProgress = document.getElementById("ai-progress");

async function refreshAi() {
  const on = form.elements.aiLocal.checked && form.elements.discover.checked;
  aiBox.hidden = !on;
  if (!on) return;
  aiInstall.hidden = true;
  if (typeof LanguageModel === "undefined") {
    aiInfo.textContent = "Non disponible sur ce navigateur (il faut Chrome 138 ou plus récent sur ordinateur). La recherche marche quand même, par mots-clés.";
    return;
  }
  let status;
  try {
    status = await LanguageModel.availability(AI_OPTIONS);
  } catch (e) {
    status = "unavailable";
  }
  if (status === "available") aiInfo.textContent = "✓ IA locale prête (Gemini Nano). Elle tourne sur votre ordinateur : rien n'est envoyé à un serveur.";
  else if (status === "downloadable" || status === "downloading") {
    aiInfo.textContent = "Chrome peut télécharger son IA locale gratuite (Gemini Nano, plusieurs Go, une seule fois). Sans elle, la recherche marche par mots-clés.";
    aiInstall.hidden = false;
  } else aiInfo.textContent = "Cet ordinateur ne peut pas faire tourner l'IA locale de Chrome (carte graphique, mémoire ou espace disque insuffisants). La recherche marche quand même, par mots-clés.";
}

aiInstall.addEventListener("click", async () => {
  aiInstall.disabled = true;
  aiProgress.hidden = false;
  aiInfo.textContent = "Téléchargement en cours… (vous pouvez fermer ce menu, Chrome continue)";
  try {
    const session = await LanguageModel.create({
      ...AI_OPTIONS,
      monitor(m) {
        m.addEventListener("downloadprogress", (e) => (aiProgress.value = e.loaded));
      },
    });
    session.destroy();
    aiProgress.hidden = true;
    refreshAi();
  } catch (e) {
    aiProgress.hidden = true;
    aiInstall.disabled = false;
    aiInfo.textContent = "Le téléchargement a échoué : " + ((e && e.message) || e);
  }
});

/* ---------- "Open the site" link ---------- */
// Relay page that always points to the site's current address (the extension
// then leaves it for the real site). Updated by the content script whenever the
// user goes through a relay page, as is the last address the site was seen at.
const DEFAULT_PORTAL = "https://ww1.click/cpasbien/";
const openBtn = document.getElementById("open-btn");
const openInfo = document.getElementById("open-info");
const portalInput = document.getElementById("portal-input");
let portalUrl = DEFAULT_PORTAL;
let lastSite = null;

function openTab(url) {
  ext.tabs.create({ url });
  window.close();
}

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch (e) {
    return url;
  }
}

async function loadAddresses() {
  const r = await ext.storage.local.get(["portalUrl", "lastSite"]);
  portalUrl = r.portalUrl || DEFAULT_PORTAL;
  lastSite = r.lastSite || null;
  portalInput.value = portalUrl;
  openBtn.title = portalUrl;
  openInfo.replaceChildren();
  if (lastSite) {
    const a = document.createElement("a");
    a.href = lastSite + "/home";
    a.textContent = hostOf(lastSite);
    a.addEventListener("click", (e) => {
      e.preventDefault();
      openTab(lastSite + "/home");
    });
    openInfo.append("Via " + hostOf(portalUrl) + " · dernière adresse connue : ", a);
  } else {
    openInfo.textContent = "Via " + hostOf(portalUrl);
  }
}

openBtn.addEventListener("click", () => openTab(portalUrl));

document.getElementById("portal-save").addEventListener("click", async () => {
  let url;
  try {
    url = new URL(portalInput.value.trim());
    if (!/^https?:$/.test(url.protocol)) throw new Error();
  } catch (e) {
    saved.textContent = "Adresse invalide.";
    return;
  }
  await ext.storage.local.set({ portalUrl: url.href });
  saved.textContent = "Page relais enregistrée.";
  loadAddresses();
});

loadAddresses();
