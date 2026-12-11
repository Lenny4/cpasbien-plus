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
  return Object.keys(all).filter((k) => /^[dgt]:/.test(k));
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

form.addEventListener("change", save);
load();
