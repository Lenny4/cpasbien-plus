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

// The download goes on in Chrome when this menu is closed: its progress is kept
// in storage so that the menu shows it again when reopened.
const DL_KEY = "aiDownload";
const DL_MAX_AGE = 3 * 3600e3;
let pollTimer = null;
let watching = false;

async function readDownload() {
  const d = (await ext.storage.local.get(DL_KEY))[DL_KEY];
  return d && Date.now() - d.started < DL_MAX_AGE ? d : null;
}
let lastSaved = 0;
function saveProgress(loaded) {
  if (loaded < 1 && Date.now() - lastSaved < 1000) return;
  lastSaved = Date.now();
  readDownload().then((d) => ext.storage.local.set({ [DL_KEY]: { started: d ? d.started : Date.now(), loaded } }));
}

function showProgress(loaded) {
  aiProgress.hidden = false;
  if (typeof loaded === "number" && loaded > 0) {
    aiProgress.value = loaded;
    aiInfo.textContent = `Téléchargement de l'IA locale : ${Math.floor(loaded * 100)} %… (vous pouvez fermer ce menu, Chrome continue)`;
  } else {
    aiProgress.removeAttribute("value"); // indeterminate
    aiInfo.textContent = "Téléchargement de l'IA locale en cours… (vous pouvez fermer ce menu, Chrome continue)";
  }
}

// Follow a download Chrome is doing: progress events when Chrome lets us attach
// to it, otherwise the last known progress and a check every few seconds.
function watchDownload(last) {
  aiInstall.hidden = true;
  showProgress(last);
  if (watching) return;
  watching = true;
  LanguageModel.create({
    ...AI_OPTIONS,
    monitor(m) {
      m.addEventListener("downloadprogress", (e) => {
        showProgress(e.loaded);
        saveProgress(e.loaded);
      });
    },
  })
    .then((session) => {
      session.destroy();
      finishDownload();
    })
    .catch(() => {
      /* no click to vouch for it: the polling below follows the download */
    });
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    let status;
    try {
      status = await LanguageModel.availability(AI_OPTIONS);
    } catch (e) {
      return;
    }
    if (status === "available") finishDownload();
    else {
      const d = await readDownload();
      if (d && d.loaded > (aiProgress.value || 0)) showProgress(d.loaded);
    }
  }, 3000);
}

async function finishDownload() {
  clearInterval(pollTimer);
  watching = false;
  await ext.storage.local.remove(DL_KEY);
  aiProgress.hidden = true;
  refreshAi();
}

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
  const dl = await readDownload();
  if (status === "available") {
    if (dl) ext.storage.local.remove(DL_KEY);
    aiProgress.hidden = true;
    aiInfo.textContent = "✓ IA locale prête (Gemini Nano). Elle tourne sur votre ordinateur : rien n'est envoyé à un serveur.";
  } else if (status === "downloading" || (status === "downloadable" && dl)) watchDownload(dl && dl.loaded);
  else if (status === "downloadable") {
    aiInfo.textContent = "Chrome peut télécharger son IA locale gratuite (Gemini Nano, plusieurs Go, une seule fois). Sans elle, la recherche marche par mots-clés.";
    aiInstall.hidden = false;
  } else aiInfo.textContent = "Cet ordinateur ne peut pas faire tourner l'IA locale de Chrome (carte graphique, mémoire ou espace disque insuffisants). La recherche marche quand même, par mots-clés.";
}

aiInstall.addEventListener("click", async () => {
  aiInstall.disabled = true;
  await ext.storage.local.set({ [DL_KEY]: { started: Date.now(), loaded: 0 } });
  watching = true;
  showProgress(0);
  try {
    const session = await LanguageModel.create({
      ...AI_OPTIONS,
      monitor(m) {
        m.addEventListener("downloadprogress", (e) => {
          showProgress(e.loaded);
          saveProgress(e.loaded);
        });
      },
    });
    session.destroy();
    aiInstall.disabled = false;
    finishDownload();
  } catch (e) {
    watching = false;
    await ext.storage.local.remove(DL_KEY);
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
