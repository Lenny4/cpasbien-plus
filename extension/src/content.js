/*
 * Cpasbien+ content script.
 *
 * Injected on every http(s) page (the site keeps changing domain), but it does
 * nothing unless the page is recognised as cpasbien by its HTML structure.
 */
(function () {
  "use strict";
  if (window.__cpbxLoaded) return;
  window.__cpbxLoaded = true;

  const ext = globalThis.browser || globalThis.chrome;
  const P = globalThis.CPBX_Parser;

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
  const CACHE_TTL = 30 * 24 * 3600 * 1000; // 30 days
  const MISS_TTL = 2 * 24 * 3600 * 1000; // retry pages without poster after 2 days
  const CONCURRENCY = 3;

  /* ------------------------------------------------------------------ */
  /* Storage (chrome.storage.local, with a localStorage fallback so the  */
  /* script can also be tested by pasting it in a page).                 */
  /* ------------------------------------------------------------------ */
  const hasExtStorage = !!(ext && ext.storage && ext.storage.local);
  const store = {
    async get(keys) {
      if (hasExtStorage) return ext.storage.local.get(keys);
      const out = {};
      for (const k of [].concat(keys)) {
        const v = localStorage.getItem("cpbx:" + k);
        if (v !== null) out[k] = JSON.parse(v);
      }
      return out;
    },
    async set(obj) {
      if (hasExtStorage) return ext.storage.local.set(obj);
      for (const [k, v] of Object.entries(obj)) localStorage.setItem("cpbx:" + k, JSON.stringify(v));
    },
    async remove(keys) {
      if (hasExtStorage) return ext.storage.local.remove(keys);
      for (const k of [].concat(keys)) localStorage.removeItem("cpbx:" + k);
    },
    async all() {
      if (hasExtStorage) return ext.storage.local.get(null);
      return {};
    },
  };

  async function loadSettings() {
    try {
      const { settings } = await store.get("settings");
      return Object.assign({}, DEFAULTS, settings || {});
    } catch (e) {
      return Object.assign({}, DEFAULTS);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Click shield: registered at document_start so it runs before the    */
  /* site's pop-under scripts. Clicks inside our UI never reach them.    */
  /* ------------------------------------------------------------------ */
  const clickHandlers = [];
  let shieldAll = false; // turned on once the site is detected (and "blockPopups" is enabled)
  let lastUserInput = 0;
  function shield(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    const inUi = t.closest(".cpbx-section, .cpbx-modal-backdrop");
    if (!inUi && !shieldAll) return;
    lastUserInput = performance.now();
    // Nobody after us sees the event, in particular the site's "1 click" pop-under
    // scripts. Default actions (following a link, submitting a form, focusing an
    // input) still happen.
    e.stopImmediatePropagation();
    if (e.type !== "click") return;
    if (inUi) for (const fn of clickHandlers) fn(e);
    else siteClick(e);
  }

  // The only things the site itself does on click: Bootstrap dropdowns
  // ("Tout genre", "Tout types"). Re-implemented since its scripts no longer see clicks.
  function siteClick(e) {
    const toggle = e.target.closest('[data-toggle="dropdown"]');
    const openOnes = document.querySelectorAll(".dropdown.open, .btn-group.open");
    if (toggle) {
      e.preventDefault();
      const dd = toggle.closest(".dropdown, .btn-group") || toggle.parentElement;
      const wasOpen = dd.classList.contains("open");
      openOnes.forEach((x) => x.classList.remove("open"));
      if (!wasOpen) dd.classList.add("open");
      toggle.setAttribute("aria-expanded", String(!wasOpen));
      return;
    }
    if (!e.target.closest(".dropdown-menu")) openOnes.forEach((x) => x.classList.remove("open"));
  }
  for (const type of ["click", "auxclick", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend"]) {
    window.addEventListener(type, shield, { capture: true, passive: type.startsWith("touch") });
  }

  /* ------------------------------------------------------------------ */
  /* Detection                                                            */
  /* ------------------------------------------------------------------ */
  function detectWrapper() {
    // ww1.click/cpasbien/ : full page iframe pointing to the real site, surrounded by ads.
    const frame = document.querySelector("iframe#main-iframe");
    if (!frame || !document.querySelector(".banner_wrapper")) return null;
    try {
      const u = new URL(frame.getAttribute("src"), location.href);
      if (!/^https?:$/.test(u.protocol) || u.origin === location.origin) return null;
      return u.href;
    } catch (e) {
      return null;
    }
  }

  function detectSite() {
    return !!(
      document.querySelector("#conteneur") &&
      document.querySelector('form#rechercher input[name="torrentSearch"]') &&
      document.querySelector("#gauche")
    );
  }

  /* ------------------------------------------------------------------ */
  /* Small DOM helper                                                     */
  /* ------------------------------------------------------------------ */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "dataset") Object.assign(el.dataset, v);
        else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? "" : v);
      }
    }
    for (const c of children.flat()) {
      if (c === null || c === undefined || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  function hashHue(s) {
    let x = 0;
    for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(x) % 360;
  }
  function placeholderBg(title) {
    const hue = hashHue(title);
    return `linear-gradient(160deg, hsl(${hue} 45% 34%), hsl(${(hue + 40) % 360} 50% 18%))`;
  }
  function initials(title) {
    return title
      .replace(/[^\p{L}\p{N} ]/gu, " ")
      .split(/\s+/)
      .filter((w) => w && !/^(the|le|la|les|l|a|an|un|une|de|des|du)$/i.test(w))
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  }
  function fmtNum(n) {
    return n >= 10000 ? (n / 1000).toFixed(0) + "k" : String(n);
  }

  /* ------------------------------------------------------------------ */
  /* Reading the original lists                                           */
  /* ------------------------------------------------------------------ */
  function readRows(table, baseUrl) {
    const items = [];
    for (const tr of table.querySelectorAll("tr")) {
      const a = tr.querySelector("a.titre") || tr.querySelector('a[href*="detail/"]');
      if (!a) continue;
      const href = a.getAttribute("href");
      if (!href) continue;
      const url = new URL(href, baseUrl).href;
      const name = (a.getAttribute("title") || a.textContent || "").replace(/\s+/g, " ").trim();
      if (!name) continue;
      const sizeText = (tr.querySelector(".poid")?.textContent || "").trim();
      const seeds = parseInt(tr.querySelector(".up")?.textContent || "0", 10) || 0;
      const leech = parseInt(tr.querySelector(".down")?.textContent || "0", 10) || 0;
      items.push(makeItem({ url, name, sizeText, seeds, leech }));
    }
    return items;
  }

  function makeItem({ url, name, sizeText, seeds, leech }) {
    return { url, id: detailId(url), name, sizeText, size: P.parseSize(sizeText), seeds, leech, parsed: P.parseRelease(name) };
  }
  const rawItem = (it) => ({ url: it.url, name: it.name, sizeText: it.sizeText, seeds: it.seeds, leech: it.leech });

  function detailId(url) {
    const m = String(url).match(/detail\/([^/?#]+)/);
    return m ? m[1] : url;
  }

  /* ------------------------------------------------------------------ */
  /* Detail pages: poster, synopsis, genres, direct download link         */
  /* ------------------------------------------------------------------ */
  const memCache = new Map(); // id -> details | Promise
  const queue = [];
  let running = 0;

  function pump() {
    while (running < CONCURRENCY && queue.length) {
      const job = queue.shift();
      running++;
      job
        .run()
        .then(job.resolve, job.reject)
        .finally(() => {
          running--;
          pump();
        });
    }
  }
  function enqueue(run, priority) {
    return new Promise((resolve, reject) => {
      const job = { run, resolve, reject };
      if (priority) queue.unshift(job);
      else queue.push(job);
      pump();
    });
  }

  function parseDetail(html, url) {
    let start = html.indexOf('id="gauche"');
    start = start >= 0 ? html.lastIndexOf("<", start) : 0;
    let end = html.indexOf('id="vpnvpn"', start);
    if (end < 0) end = start + 40000;
    const doc = new DOMParser().parseFromString(html.slice(start, end), "text/html");
    const abs = (v) => (v ? new URL(v, url).href : null);

    const img = doc.querySelector("#bigcover img");
    let cover = img ? abs(img.getAttribute("src")) : null;
    if (cover && /\/themes\/|no[-_]?image|default/i.test(cover)) cover = null;

    const dl = doc.querySelector('.btn-download a[href], a[href*="get_torrent"]');
    const download = dl ? abs(dl.getAttribute("href")) : null;
    const magnetA = doc.querySelector('a[href^="magnet:"]');

    let desc = "";
    const ps = doc.querySelectorAll("#textefiche p");
    for (const p of ps) {
      const t = p.textContent.replace(/\s+/g, " ").trim();
      if (t.length > desc.length && !p.querySelector(".maxi")) desc = t;
    }
    const prettyTitle = (doc.querySelector("#textefiche .maxi")?.textContent || "").trim();

    const info = (doc.querySelector("#infosficher")?.textContent || "").replace(/\s+/g, " ");
    const genres = (info.match(/Sous-Cat[ée]gories\s*:\s*(.*?)\s*Poids/i) || [])[1] || "";
    const date = (info.match(/Date\s*:\s*([\d-/]+)/i) || [])[1] || "";
    const category = (info.match(/Cat[ée]gories\s*:\s*(.*?)\s*Sous-Cat/i) || [])[1] || "";

    return {
      cover,
      download,
      magnet: magnetA ? magnetA.getAttribute("href") : null,
      desc: desc.slice(0, 1200),
      prettyTitle,
      genres,
      date,
      category,
      t: Date.now(),
    };
  }

  async function getDetail(item, priority) {
    const id = item.id;
    if (memCache.has(id)) return memCache.get(id);
    const p = (async () => {
      const key = "d:" + id;
      const cached = (await store.get(key))[key];
      if (cached && Date.now() - cached.t < (cached.cover ? CACHE_TTL : MISS_TTL)) return cached;
      return enqueue(async () => {
        const res = await fetch(item.url, { credentials: "include" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const d = parseDetail(await res.text(), item.url);
        store.set({ [key]: d }).catch(() => {});
        return d;
      }, priority);
    })();
    memCache.set(id, p);
    p.catch(() => memCache.delete(id));
    return p;
  }

  async function pruneCache() {
    if (!hasExtStorage || Math.random() > 0.05) return;
    try {
      const all = await store.all();
      const now = Date.now();
      const old = Object.keys(all).filter((k) => /^[dgtw]:/.test(k) && (!all[k] || now - (all[k].t || 0) > CACHE_TTL));
      if (old.length) await store.remove(old);
    } catch (e) {
      /* ignore */
    }
  }

  /* ------------------------------------------------------------------ */
  /* Group helpers                                                        */
  /* ------------------------------------------------------------------ */
  const FRENCH_AUDIO = new Set(["MULTI", "TRUEFRENCH", "FRENCH", "VFF", "VF2", "VFQ", "VFI", "VOF", "VF"]);

  function sortedItems(group) {
    return group.items.slice().sort((a, b) => {
      if (a.parsed.episode !== b.parsed.episode) {
        // Season packs first, then latest episode first.
        if (a.parsed.episode === null) return -1;
        if (b.parsed.episode === null) return 1;
        return b.parsed.episode - a.parsed.episode;
      }
      return b.parsed.resolutionRank - a.parsed.resolutionRank || b.seeds - a.seeds;
    });
  }
  function bestItem(group) {
    return group.items.reduce((best, it) => (it.seeds > best.seeds ? it : best), group.items[0]);
  }
  function groupSummary(group) {
    const res = new Map();
    const langs = new Set();
    let hdr = false;
    let seeds = 0;
    for (const it of group.items) {
      const p = it.parsed;
      if (p.resolution) res.set(p.resolution, p.resolutionRank);
      p.languages.forEach((l) => langs.add(l));
      hdr = hdr || p.hdr;
      seeds = Math.max(seeds, it.seeds);
    }
    const resolutions = [...res.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
    return { resolutions, langs: [...langs], hdr, seeds };
  }
  function langBadges(langs) {
    // Keep it short on cards: MULTI / VF / VOSTFR
    const out = [];
    if (langs.includes("MULTI")) out.push("MULTI");
    if (langs.some((l) => FRENCH_AUDIO.has(l) && l !== "MULTI")) out.push(langs.includes("TRUEFRENCH") ? "TRUEFRENCH" : "VF");
    if (langs.includes("VOSTFR")) out.push("VOSTFR");
    return out;
  }
  function subtitleOf(group) {
    const parts = [];
    if (group.year) parts.push(group.year);
    if (group.season !== null && group.season !== undefined) parts.push("Saison " + group.season);
    if (group.altTitle) parts.push(group.altTitle);
    return parts.join(" · ");
  }

  /* ------------------------------------------------------------------ */
  /* Enhancer                                                             */
  /* ------------------------------------------------------------------ */
  let settings = DEFAULTS;
  let posterObserver = null;
  const groupRefs = new WeakMap(); // card element -> {group, section}

  function setupPosterObserver() {
    if (!settings.posters || !("IntersectionObserver" in window)) return;
    posterObserver = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          posterObserver.unobserve(e.target);
          const ref = groupRefs.get(e.target);
          if (ref) loadPoster(ref.group, e.target);
        }
      },
      { rootMargin: "600px 0px" }
    );
  }

  async function loadPoster(group, card) {
    if (group.cover) return applyCover(card, group.cover);
    const gkey = "g:" + group.key;
    const cached = (await store.get(gkey))[gkey];
    if (cached && cached.cover && Date.now() - cached.t < CACHE_TTL) {
      group.cover = cached.cover;
      return applyCover(card, cached.cover);
    }
    card.classList.add("cpbx-loading");
    const candidates = group.items.slice().sort((a, b) => b.seeds - a.seeds).slice(0, 3);
    for (const it of candidates) {
      try {
        const d = await getDetail(it);
        if (d.cover) {
          group.cover = d.cover;
          group.detail = group.detail || d;
          store.set({ [gkey]: { cover: d.cover, t: Date.now() } }).catch(() => {});
          applyCover(card, d.cover);
          break;
        }
      } catch (e) {
        /* try next */
      }
    }
    card.classList.remove("cpbx-loading");
  }

  function applyCover(card, url) {
    const img = card.querySelector(".cpbx-poster img");
    if (!img || img.getAttribute("src") === url) return;
    img.onload = () => img.classList.add("cpbx-loaded");
    img.onerror = () => img.remove();
    img.referrerPolicy = "no-referrer";
    img.src = url;
  }

  function buildCard(group) {
    const card = h("a", {
      class: "cpbx-card",
      href: bestItem(group).url,
      tabindex: "0",
    });
    const poster = h(
      "div",
      { class: "cpbx-poster" },
      h("div", { class: "cpbx-ph" }, h("div", { class: "cpbx-ph-initials" }, initials(group.title)), group.title),
      h("img", { alt: "", decoding: "async" })
    );
    poster.style.setProperty("--cpbx-ph", placeholderBg(group.title));
    card.append(poster, h("div", { class: "cpbx-info" }));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        openModal(group);
      }
    });
    if (group.cover) applyCover(card, group.cover);
    updateCard(card, group);
    return card;
  }

  function updateCard(card, group) {
    const sum = groupSummary(group);
    const n = group.items.length;
    card.href = bestItem(group).url;
    card.title = group.items.map((i) => i.name).join("\n");
    const poster = card.querySelector(".cpbx-poster");
    poster.querySelectorAll(".cpbx-pill").forEach((p) => p.remove());
    if (n > 1) poster.append(h("span", { class: "cpbx-pill cpbx-pill-count" }, n + " versions"));
    poster.append(h("span", { class: "cpbx-pill cpbx-pill-seeds", title: "Seeders (max)" }, h("b", null, "▲ "), fmtNum(sum.seeds)));

    const badges = h("div", { class: "cpbx-badges" });
    for (const r of sum.resolutions) badges.append(h("span", { class: "cpbx-badge cpbx-badge-res" + (r === "4K" ? " cpbx-badge-4k" : "") }, r));
    if (sum.hdr) badges.append(h("span", { class: "cpbx-badge cpbx-badge-hdr" }, "HDR"));
    for (const l of langBadges(sum.langs)) badges.append(h("span", { class: "cpbx-badge cpbx-badge-lang" }, l));

    const info = card.querySelector(".cpbx-info");
    info.replaceChildren(
      h("h3", { class: "cpbx-title" }, group.title),
      h("div", { class: "cpbx-sub" }, subtitleOf(group) || " "),
      group.why ? h("div", { class: "cpbx-why", title: group.why }, group.why) : null,
      badges
    );
    // data for filtering / sorting
    card.dataset.search = P.normalizeTitle(group.title + " " + (group.altTitle || "") + " " + group.items.map((i) => i.name).join(" "));
  }

  /* ---------------- Section (one per original table) ---------------- */
  function enhanceTable(table, { main }) {
    const items = readRows(table, location.href);
    if (!items.length) return null;

    const section = {
      grouper: new P.Grouper(),
      cards: new Map(), // group -> card
      order: 0,
      el: h("div", { class: "cpbx-section" }),
      grid: h("div", { class: "cpbx-grid" }),
      filters: { q: "", res: new Set(), lang: new Set(), sort: "site" },
      stats: null,
    };
    if (main) section.el.append(buildToolbar(section));
    section.el.append(section.grid);
    table.classList.add("cpbx-replaced");
    table.after(section.el);
    addItems(section, items);
    return section;
  }

  function addItems(section, items) {
    for (const item of items) {
      let group;
      let created;
      if (settings.grouping) ({ group, created } = section.grouper.add(item));
      else {
        group = { key: item.url, title: item.parsed.title, altTitle: item.parsed.altTitle, year: item.parsed.year, season: item.parsed.season, items: [item] };
        created = true;
      }
      if (created) {
        group.order = section.order++;
        const card = buildCard(group);
        section.cards.set(group, card);
        groupRefs.set(card, { group, section });
        section.grid.append(card);
        if (posterObserver) posterObserver.observe(card);
      } else {
        updateCard(section.cards.get(group), group);
      }
    }
    applyFilters(section);
  }

  function buildToolbar(section) {
    const f = section.filters;
    const search = h("input", { type: "search", placeholder: "Filtrer cette page…", "aria-label": "Filtrer" });
    search.addEventListener("input", () => {
      f.q = P.normalizeTitle(search.value);
      applyFilters(section);
    });
    const chip = (label, setName, value) => {
      const b = h("button", { type: "button", class: "cpbx-chip", "aria-pressed": "false", dataset: { cpbxChip: setName, value } }, label);
      return b;
    };
    const sort = h(
      "select",
      { "aria-label": "Trier" },
      h("option", { value: "site" }, "Ordre du site"),
      h("option", { value: "seeds" }, "Plus de seeders"),
      h("option", { value: "year" }, "Plus récents (année)"),
      h("option", { value: "title" }, "Titre A → Z"),
      h("option", { value: "versions" }, "Plus de versions")
    );
    sort.addEventListener("change", () => {
      f.sort = sort.value;
      applyFilters(section);
    });
    section.stats = h("span", { class: "cpbx-stats" });
    return h(
      "div",
      { class: "cpbx-toolbar" },
      search,
      h("div", { class: "cpbx-chips" }, h("span", { class: "cpbx-chips-label" }, "Qualité"), chip("4K", "res", "4K"), chip("1080p", "res", "1080p"), chip("720p", "res", "720p")),
      h("div", { class: "cpbx-chips" }, h("span", { class: "cpbx-chips-label" }, "Langue"), chip("VF", "lang", "VF"), chip("MULTI", "lang", "MULTI"), chip("VOSTFR", "lang", "VOSTFR")),
      sort,
      section.stats
    );
  }

  function itemMatches(it, f) {
    const p = it.parsed;
    if (f.res.size && !f.res.has(p.resolution)) return false;
    if (f.lang.size) {
      const ok =
        (f.lang.has("VF") && p.languages.some((l) => FRENCH_AUDIO.has(l))) ||
        (f.lang.has("MULTI") && p.languages.includes("MULTI")) ||
        (f.lang.has("VOSTFR") && p.languages.includes("VOSTFR"));
      if (!ok) return false;
    }
    return true;
  }

  function applyFilters(section) {
    const f = section.filters;
    const entries = [...section.cards.entries()];
    let visible = 0;
    let torrents = 0;
    for (const [group, card] of entries) {
      const show = (!f.q || card.dataset.search.includes(f.q)) && group.items.some((it) => itemMatches(it, f));
      card.hidden = !show;
      if (show) {
        visible++;
        torrents += group.items.length;
      }
    }
    const cmp = {
      site: (a, b) => a[0].order - b[0].order,
      seeds: (a, b) => groupSummary(b[0]).seeds - groupSummary(a[0]).seeds,
      year: (a, b) => (b[0].year || 0) - (a[0].year || 0) || a[0].order - b[0].order,
      title: (a, b) => a[0].title.localeCompare(b[0].title, "fr", { sensitivity: "base" }),
      versions: (a, b) => b[0].items.length - a[0].items.length || a[0].order - b[0].order,
    }[f.sort];
    entries.sort(cmp);
    // Only touch the DOM when the order actually changed (moving hundreds of
    // cards around while the user scrolls is useless and can upset scrolling).
    const current = [...section.grid.children].filter((el) => el.classList.contains("cpbx-card"));
    if (current.length !== entries.length || entries.some(([, card], i) => current[i] !== card)) {
      const frag = document.createDocumentFragment();
      for (const [, card] of entries) frag.append(card);
      section.grid.append(frag);
    }
    let empty = section.grid.querySelector(".cpbx-empty");
    if (!visible && !empty) section.grid.append(h("div", { class: "cpbx-empty" }, "Aucun résultat avec ces filtres."));
    else if (visible && empty) empty.remove();
    if (section.stats) section.stats.textContent = `${visible} titre${visible > 1 ? "s" : ""} · ${torrents} torrent${torrents > 1 ? "s" : ""}`;
  }

  /* ---------------- Infinite scroll ---------------- */
  function nextPageUrl(doc, base) {
    const pag = doc.querySelector(".pagination");
    if (!pag) return null;
    const current = pag.querySelector("li.disabled, li.active");
    let li = current ? current.nextElementSibling : null;
    while (li && !li.querySelector("a[href]")) li = li.nextElementSibling;
    const a = li && li.querySelector("a[href]");
    if (!a) return null;
    const href = a.getAttribute("href");
    if (!href || href === "#") return null;
    return new URL(href, base).href;
  }

  /*
   * Back button: the site's pages usually don't stay in the browser's back/forward
   * cache, so coming back to a list would only show its first 50 torrents, at the
   * top. The pages loaded by the infinite scroll and the scroll position are kept
   * in sessionStorage (this tab only) and put back on a back/forward navigation.
   */
  const LIST_KEY = "cpbx:list:" + location.pathname + location.search;
  function navigationType() {
    try {
      return performance.getEntriesByType("navigation")[0]?.type || null;
    } catch (e) {
      return null;
    }
  }
  function readSession(key) {
    try {
      return JSON.parse(sessionStorage.getItem(key));
    } catch (e) {
      return null;
    }
  }
  function writeSession(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* quota: ignore */
    }
  }

  function setupInfiniteScroll(section) {
    const pag = document.querySelector(".pagination");
    let next = nextPageUrl(document, location.href);
    if (!pag || !next) return;
    const seen = new Set([location.href]);
    // Torrents already in the list: the site sometimes answers a page with an
    // earlier one (page 1 for page 2), which must not end the list.
    const firstTable = document.querySelector("table.table-corps");
    const known = new Set(firstTable ? readRows(firstTable, location.href).map((it) => it.url) : []);
    const status = h("span", null);
    const btn = h("button", { type: "button", dataset: { cpbxAction: "more" } }, "Charger la suite");
    const more = h("div", { class: "cpbx-more" }, btn, status);
    section.el.append(more);
    pag.closest("ul, div")?.style.setProperty("display", "none");
    let busy = false;

    const state = { extra: [], next, seen: [location.href] };
    const saveState = () => {
      state.next = next;
      state.seen = [...seen];
      writeSession(LIST_KEY, state);
    };
    const saved = navigationType() === "back_forward" ? readSession(LIST_KEY) : null;
    const savedY = navigationType() === "back_forward" ? readSession(LIST_KEY + ":y") : null;
    if (saved && Array.isArray(saved.extra) && saved.extra.length) {
      const extra = saved.extra.filter((it) => it && !known.has(it.url) && known.add(it.url));
      addItems(section, extra.map(makeItem));
      state.extra = extra;
      next = saved.next || null;
      (saved.seen || []).forEach((u) => seen.add(u));
      if (!next) {
        btn.hidden = true;
        status.textContent = "Fin de la liste.";
      }
    }
    if (typeof savedY === "number" && savedY > 0) {
      // Put the user back where they were (the grid's height doesn't depend on images).
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      const restore = () => window.scrollTo(0, Math.min(savedY, document.documentElement.scrollHeight));
      requestAnimationFrame(restore);
      window.addEventListener("load", () => {
        if (Math.abs(window.scrollY - savedY) > 200 && performance.now() - lastUserInput > 2000) restore();
      }, { once: true });
    }
    let yTimer = null;
    const saveY = () => writeSession(LIST_KEY + ":y", Math.round(window.scrollY));
    window.addEventListener("scroll", () => {
      clearTimeout(yTimer);
      yTimer = setTimeout(saveY, 250);
    }, { passive: true });
    window.addEventListener("pagehide", saveY);

    async function load() {
      if (busy || !next) return;
      busy = true;
      btn.hidden = true;
      status.textContent = "Chargement…";
      try {
        const url = next;
        let items = [];
        let after = null;
        for (let attempt = 0; ; attempt++) {
          const res = await fetch(url, { credentials: "include", cache: attempt ? "reload" : "default" });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const doc = new DOMParser().parseFromString(await res.text(), "text/html");
          const table = doc.querySelector("table.table-corps");
          const rows = table ? readRows(table, url) : [];
          after = nextPageUrl(doc, url);
          items = rows.filter((it) => !known.has(it.url));
          // A page we already have (stale answer): its "next" points back to a loaded page.
          const stale = rows.length > 0 && (!items.length || (after && seen.has(after)));
          if (!stale) break;
          if (attempt >= 3) {
            // Really a page of repeats, but the list goes on: carry on past it.
            if (after && !seen.has(after)) break;
            throw new Error("stale page");
          }
          await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
        }
        seen.add(url);
        items.forEach((it) => known.add(it.url));
        addItems(section, items);
        next = after && !seen.has(after) ? after : null;
        state.extra.push(...items.map(rawItem));
        saveState();
        status.textContent = "";
        if (!next) {
          status.textContent = "Fin de la liste.";
          io.disconnect();
        } else btn.hidden = false;
      } catch (e) {
        status.textContent = "Erreur de chargement. ";
        btn.hidden = false;
      }
      busy = false;
      // Still visible? keep going.
      requestAnimationFrame(() => {
        if (next && more.getBoundingClientRect().top < window.innerHeight + 800) load();
      });
    }
    clickHandlers.push((e) => {
      if (e.target.closest('[data-cpbx-action="more"]')) load();
    });
    const io = new IntersectionObserver((entries) => entries.some((x) => x.isIntersecting) && load(), { rootMargin: "800px 0px" });
    io.observe(more);
  }

  /* ---------------- Modal ---------------- */
  let modalEl = null;
  let lastFocus = null;

  function closeModal() {
    if (!modalEl) return;
    modalEl.remove();
    modalEl = null;
    document.documentElement.classList.remove("cpbx-modal-open");
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  function badgeRow(p) {
    const b = [];
    if (p.resolution) b.push(h("span", { class: "cpbx-badge cpbx-badge-res" + (p.resolution === "4K" ? " cpbx-badge-4k" : "") }, p.resolution));
    if (p.hdr) b.push(h("span", { class: "cpbx-badge cpbx-badge-hdr" }, "HDR"));
    if (p.source) b.push(h("span", { class: "cpbx-badge" }, p.source));
    for (const l of p.languages) b.push(h("span", { class: "cpbx-badge cpbx-badge-lang" }, l));
    if (p.codec) b.push(h("span", { class: "cpbx-badge" }, p.codec));
    return h("div", { class: "cpbx-v-badges" }, b);
  }

  /* ---------------- Other versions via the site search ---------------- */
  const searchCache = new Map();
  function siteSearch(term) {
    term = term
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 49)
      .trim();
    if (term.length < 2) return Promise.resolve([]);
    if (!searchCache.has(term)) {
      const p = enqueue(async () => {
        const url = new URL("/recherche/" + encodeURIComponent(term), location.origin).href;
        const res = await fetch(url, { credentials: "include" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const doc = new DOMParser().parseFromString(await res.text(), "text/html");
        const table = doc.querySelector("table.table-corps");
        return table ? readRows(table, url) : [];
      }, true);
      p.catch(() => searchCache.delete(term));
      searchCache.set(term, p);
    }
    return searchCache.get(term);
  }

  function titleKeys(p) {
    const keys = new Set([P.normalizeTitle(p.title)]);
    if (p.altTitle) keys.add(P.normalizeTitle(p.altTitle));
    keys.delete("");
    return keys;
  }

  /** Does a torrent found by the search belong to this group (same film / same season)? */
  function belongsTo(group, it) {
    const p = it.parsed;
    if ((p.season ?? null) !== (group.season ?? null)) return false;
    if (group.year && p.year && group.year !== p.year) return false;
    if (!group.year && p.year && group.items.some((x) => x.parsed.year && x.parsed.year !== p.year)) return false;
    const known = new Set();
    for (const x of group.items) titleKeys(x.parsed).forEach((k) => known.add(k));
    for (const k of titleKeys(p)) if (known.has(k)) return true;
    return false;
  }

  async function searchMoreVersions(group) {
    const terms = [group.title];
    if (group.altTitle && P.normalizeTitle(group.altTitle) !== P.normalizeTitle(group.title)) terms.push(group.altTitle);
    const results = (await Promise.allSettled(terms.map(siteSearch))).flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    const added = [];
    for (const it of results) {
      if (group.items.some((x) => x.url === it.url || x.id === it.id)) continue;
      if (added.some((x) => x.url === it.url)) continue;
      if (!belongsTo(group, it)) continue;
      it.fromSearch = true;
      added.push(it);
    }
    if (added.length) {
      group.items.push(...added);
      if (!group.altTitle) group.altTitle = added.find((x) => x.parsed.altTitle)?.parsed.altTitle || null;
      for (const s of sections) {
        if (!s.cards.has(group)) continue;
        updateCard(s.cards.get(group), group);
        applyFilters(s);
      }
    }
    return added;
  }

  /* ---------------- Trailer (YouTube) ---------------- */
  const canMessage = !!(ext && ext.runtime && ext.runtime.sendMessage);

  async function findTrailer(group) {
    const key = "t:" + group.key;
    const cached = (await store.get(key))[key];
    if (cached && Date.now() - cached.t < CACHE_TTL) return cached;
    const parts = [group.altTitle || group.title];
    if (group.season !== null && group.season !== undefined) parts.push("saison " + group.season);
    if (group.year) parts.push(group.year);
    parts.push("bande annonce");
    const r = await ext.runtime.sendMessage({ type: "cpbx:trailer", query: parts.join(" ") });
    if (!r || r.error) throw new Error((r && r.error) || "no response");
    const entry = { videoId: r.videoId || null, title: r.title || "", t: Date.now() };
    store.set({ [key]: entry }).catch(() => {});
    return entry;
  }

  /** Films / series only (no trailer for music, software, ebooks…), judged from the release names. */
  function looksLikeVideo(group) {
    if (group.items.some((it) => /\b(flac|mp3|ogg|320 ?kbps|epub|pdf|azw3|nsp|xci|crack|keygen|preactivated)\b/i.test(it.name))) return false;
    return group.items.some((it) => {
      const p = it.parsed;
      return p.resolution || p.codec || p.hdr || (p.season !== null && p.season !== undefined) || ["WEB-DL", "WEBRip", "BluRay", "REMUX", "HDLight", "HDTV", "DVDRip", "CAM"].includes(p.source);
    });
  }

  /* ---------------- Modal ---------------- */
  let modalActions = {};

  function openModal(group) {
    closeModal();
    lastFocus = document.activeElement;
    const best = bestItem(group);
    const isSeries = group.season !== null && group.season !== undefined;
    const alive = () => modalEl === myModal;

    const posterImg = h("img", { alt: "", referrerpolicy: "no-referrer" });
    const poster = h(
      "div",
      { class: "cpbx-modal-poster" },
      h("div", { class: "cpbx-ph" }, h("div", { class: "cpbx-ph-initials" }, initials(group.title)), group.title)
    );
    poster.style.setProperty("--cpbx-ph", placeholderBg(group.title));
    const bg = h("div", { class: "cpbx-modal-bg" });
    const desc = h("div", { class: "cpbx-modal-desc" }, "Chargement de la fiche…");
    const tags = h("div", { class: "cpbx-modal-tags" });
    const genreTags = h("span", { class: "cpbx-modal-tags" });
    const altEl = h("div", { class: "cpbx-modal-alt" }, subtitleOf(group));

    const renderTags = () => {
      const sum = groupSummary(group);
      tags.replaceChildren();
      for (const r of sum.resolutions) tags.append(h("span", { class: "cpbx-badge cpbx-badge-res" + (r === "4K" ? " cpbx-badge-4k" : "") }, r));
      if (sum.hdr) tags.append(h("span", { class: "cpbx-badge cpbx-badge-hdr" }, "HDR"));
      for (const l of sum.langs) tags.append(h("span", { class: "cpbx-badge cpbx-badge-lang" }, l));
      tags.append(genreTags);
    };
    renderTags();

    const setCover = (url) => {
      if (!url) return;
      posterImg.src = url;
      posterImg.onerror = () => posterImg.remove();
      if (!posterImg.isConnected) poster.append(posterImg);
      poster.querySelector(".cpbx-ph")?.remove();
      bg.style.backgroundImage = `url("${url.replace(/"/g, "%22")}")`;
    };
    if (group.cover) setCover(group.cover);

    // ----- versions table -----
    const tbody = h("tbody");
    const countEl = h("span");
    const searchStatus = h("span", { class: "cpbx-search-status" });

    const renderRows = () => {
      const items = sortedItems(group);
      const top = bestItem(group);
      countEl.textContent = items.length > 1 ? `${items.length} versions disponibles` : "1 version";
      tbody.replaceChildren();
      for (const it of items) {
        const dlBtn = h("a", { class: "cpbx-btn cpbx-btn-primary", href: it.url, "aria-disabled": "true", title: "Télécharger le .torrent" }, "⬇ Torrent");
        tbody.append(
          h(
            "tr",
            { class: [it === top && items.length > 1 ? "cpbx-best" : "", it.fromSearch ? "cpbx-found" : ""].join(" ").trim() || null },
            isSeries ? h("td", { class: "cpbx-v-ep" }, it.parsed.episode !== null ? "E" + String(it.parsed.episode).padStart(2, "0") : "Saison") : null,
            h(
              "td",
              null,
              h("div", { class: "cpbx-v-badges" }, badgeRow(it.parsed), it.fromSearch ? h("span", { class: "cpbx-badge cpbx-badge-found", title: "Trouvé par la recherche, absent de la page" }, "+ recherche") : null),
              h("div", { class: "cpbx-v-name" }, it.name)
            ),
            h("td", { class: "cpbx-num" }, it.sizeText),
            h("td", { class: "cpbx-num cpbx-seed", title: "Seeders" }, String(it.seeds)),
            h("td", { class: "cpbx-num cpbx-leech", title: "Leechers" }, String(it.leech)),
            h("td", { class: "cpbx-actions" }, h("a", { class: "cpbx-btn", href: it.url, title: "Ouvrir la fiche du torrent" }, "Fiche"), dlBtn)
          )
        );
        getDetail(it, true)
          .then((d) => {
            if (d.download) {
              dlBtn.href = d.download;
              dlBtn.removeAttribute("aria-disabled");
            } else if (d.magnet) {
              dlBtn.href = d.magnet;
              dlBtn.textContent = "🧲 Magnet";
              dlBtn.removeAttribute("aria-disabled");
            }
            if (!group.cover && d.cover) {
              group.cover = d.cover;
              setCover(d.cover);
              const card = findCard(group);
              if (card) applyCover(card, d.cover);
            }
          })
          .catch(() => dlBtn.removeAttribute("aria-disabled"));
      }
    };
    renderRows();

    const table = h(
      "table",
      { class: "cpbx-variants" },
      h(
        "thead",
        null,
        h(
          "tr",
          null,
          isSeries ? h("th", null, "Ép.") : null,
          h("th", null, "Version"),
          h("th", { class: "cpbx-num" }, "Taille"),
          h("th", { class: "cpbx-num" }, "Seed"),
          h("th", { class: "cpbx-num" }, "Leech"),
          h("th", null, "")
        )
      ),
      tbody
    );

    // ----- trailer -----
    const trailerBox = h("div", { class: "cpbx-trailer-box" });
    const trailerWrap = h("div", { class: "cpbx-trailer-wrap", hidden: true }, h("div", { class: "cpbx-variants-title" }, "Bande-annonce"), trailerBox);
    modalActions = {
      play: () => {
        const id = trailerBox.dataset.videoId;
        if (!id) return;
        trailerBox.replaceChildren(
          h("iframe", {
            class: "cpbx-keep cpbx-trailer-frame",
            src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`,
            title: "Bande-annonce",
            allow: "autoplay; encrypted-media; picture-in-picture; fullscreen",
            allowfullscreen: true,
            referrerpolicy: "strict-origin-when-cross-origin",
          })
        );
      },
    };
    const showTrailer = (tr) => {
      if (!alive() || !tr || !tr.videoId) return;
      trailerBox.dataset.videoId = tr.videoId;
      trailerBox.replaceChildren(
        h(
          "button",
          {
            type: "button",
            class: "cpbx-trailer",
            dataset: { cpbxAction: "play" },
            style: { backgroundImage: `url("https://i.ytimg.com/vi/${encodeURIComponent(tr.videoId)}/hqdefault.jpg")` },
            "aria-label": "Lire la bande-annonce",
          },
          h("span", { class: "cpbx-play" }, "▶"),
          tr.title ? h("span", { class: "cpbx-trailer-title" }, tr.title) : null
        ),
        h(
          "a",
          { class: "cpbx-trailer-link", href: `https://www.youtube.com/watch?v=${encodeURIComponent(tr.videoId)}`, target: "_blank", rel: "noopener noreferrer" },
          "Ouvrir sur YouTube ↗"
        )
      );
      trailerWrap.hidden = false;
      // Opening the card was a click, so the browser usually allows playback with sound.
      if (settings.trailerAutoplay) modalActions.play();
    };

    const closeBtn = h("button", { type: "button", class: "cpbx-close", "aria-label": "Fermer", dataset: { cpbxAction: "close" } }, "×");
    const modal = h(
      "div",
      { class: "cpbx-modal", role: "dialog", "aria-modal": "true", "aria-label": group.title },
      closeBtn,
      h(
        "div",
        { class: "cpbx-modal-hero" },
        bg,
        poster,
        h(
          "div",
          { class: "cpbx-modal-meta" },
          h("h2", null, group.title),
          altEl,
          group.why || group.wiki
            ? h(
                "div",
                { class: "cpbx-modal-why" },
                group.why || "",
                group.wiki ? [group.why ? " · " : "", h("a", { href: group.wiki, target: "_blank", rel: "noopener noreferrer" }, "Wikipédia ↗")] : null
              )
            : null,
          tags,
          desc
        )
      ),
      trailerWrap,
      h("div", { class: "cpbx-variants-wrap" }, h("div", { class: "cpbx-variants-title" }, countEl, searchStatus), table)
    );
    const myModal = h("div", { class: "cpbx-modal-backdrop", dataset: { cpbxAction: "backdrop" } }, modal);
    modalEl = myModal;
    document.body.append(modalEl);
    document.documentElement.classList.add("cpbx-modal-open");
    closeBtn.focus({ preventScroll: true });

    // Header details from the best torrent, then the trailer (films / series only).
    getDetail(best, true)
      .then((d) => {
        if (!alive()) return;
        desc.textContent = d.desc || "";
        if (d.genres) genreTags.replaceChildren(...d.genres.split(/\s*,\s*/).filter(Boolean).map((g) => h("span", { class: "cpbx-badge" }, g)));
        if (!group.cover && d.cover) {
          group.cover = d.cover;
          const card = findCard(group);
          if (card) applyCover(card, d.cover);
        }
        setCover(group.cover || d.cover);
        return d;
      })
      .catch(() => {
        if (alive()) desc.textContent = "";
      });

    // Trailer: started right away (it doesn't go through the site's request queue).
    if (settings.trailers && canMessage && looksLikeVideo(group)) findTrailer(group).then(showTrailer).catch(() => {});

    // Look for other versions of the same film with the site search.
    if (settings.searchMore) {
      searchStatus.textContent = " · recherche d'autres versions…";
      searchMoreVersions(group)
        .then((added) => {
          if (!alive()) return;
          searchStatus.textContent = added.length
            ? ` · ${added.length} trouvée${added.length > 1 ? "s" : ""} par la recherche`
            : " · aucune autre version trouvée";
          if (added.length) {
            renderRows();
            renderTags();
            altEl.textContent = subtitleOf(group);
          }
        })
        .catch(() => {
          if (alive()) searchStatus.textContent = " · la recherche a échoué";
        });
    }
  }

  function findCard(group) {
    for (const s of sections) if (s.cards.has(group)) return s.cards.get(group);
    return null;
  }

  /* ---------------- Global click handling ---------------- */
  const sections = [];

  clickHandlers.push((e) => {
    const t = e.target;
    // Modal
    if (modalEl && modalEl.contains(t)) {
      const action = t.closest("[data-cpbx-action]")?.dataset.cpbxAction;
      if (action === "close" || (action === "backdrop" && t === modalEl)) {
        e.preventDefault();
        closeModal();
      } else if (action && modalActions[action]) {
        e.preventDefault();
        modalActions[action]();
      }
      return; // links inside the modal navigate normally
    }
    // Chips
    const chipEl = t.closest("[data-cpbx-chip]");
    if (chipEl) {
      const secEl = chipEl.closest(".cpbx-section");
      const section = sections.find((s) => s.el === secEl);
      if (!section) return;
      const set = section.filters[chipEl.dataset.cpbxChip];
      const v = chipEl.dataset.value;
      if (set.has(v)) set.delete(v);
      else set.add(v);
      chipEl.setAttribute("aria-pressed", String(set.has(v)));
      applyFilters(section);
      return;
    }
    // Cards: plain left click opens the modal; ctrl/cmd/shift-click keeps the link behaviour.
    const card = t.closest(".cpbx-card");
    if (card && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      const ref = groupRefs.get(card);
      if (!ref) return;
      e.preventDefault();
      openModal(ref.group);
    }
  });

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && modalEl) {
        e.stopPropagation();
        closeModal();
      }
    },
    true
  );

  /* ---------------- "Découvrir": films primés, histoires vraies, « comme X » ---------------- */
  // The sentence is understood by keywords, or by Chrome's built-in model (Gemini Nano)
  // when available; the films come from Wikidata, then the site search finds their torrents.
  const D = globalThis.CPBX_Discover;
  const DISCOVER_PAGE = 18;
  const DISCOVER_KEY = "cpbx:discover:" + location.pathname + location.search;
  let disco = null;

  async function bgCall(msg) {
    const r = await ext.runtime.sendMessage(msg);
    if (!r) throw new Error("pas de réponse de l'extension");
    if (r.error) throw new Error(r.error);
    return r;
  }

  /**
   * One request to the Wikidata API (www.wikidata.org/w/api.php, free, no key).
   * Sent from the page, without cookies or referrer: CORS is allowed with origin=*.
   * Not the SPARQL endpoint: Wikimedia blocks it behind shared proxies (VPN,
   * Chrome's IP protection…). Api-User-Agent identifies the extension, as
   * Wikimedia asks of every tool.
   */
  async function wikidataCall(params, attempt = 0) {
    const url = "https://www.wikidata.org/w/api.php?" + new URLSearchParams({ ...params, format: "json", origin: "*", maxlag: "5" });
    const res = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Api-User-Agent": "CpasbienPlus/" + ((ext.runtime.getManifest && ext.runtime.getManifest().version) || "1") + " (https://github.com/Lenny4/cpasbien-plus)" },
    });
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      return wikidataCall(params, attempt + 1);
    }
    if (!res.ok) throw new Error(res.status === 429 ? "Wikidata est surchargé, réessayez dans une minute." : "Wikidata a répondu " + res.status);
    const json = await res.json();
    if (json.error && json.error.code === "maxlag" && attempt < 2) {
      await new Promise((r) => setTimeout(r, 3000));
      return wikidataCall(params, attempt + 1);
    }
    return json;
  }

  async function understand(text) {
    const kw = D.parseQuery(text);
    if (!settings.aiLocal) return { intent: kw, by: "kw" };
    try {
      const r = await bgCall({ type: "cpbx:ai", text });
      if (r.intent) {
        const merged = D.mergeIntents(r.intent, kw, text);
        if (D.hasCriteria(merged)) return { intent: merged, by: "ai" };
      }
    } catch (e) {
      console.info("[Cpasbien+] IA locale indisponible, analyse par mots-clés", e);
    }
    return { intent: kw, by: "kw" };
  }

  /** Torrents of the site for a Wikidata film (films only, same title, year ±1). */
  async function findOnSite(film) {
    const items = [];
    for (const term of D.searchTerms(film)) {
      let found = [];
      try {
        found = await siteSearch(term);
      } catch (e) {
        /* next term */
      }
      for (const it of found) if (!items.some((x) => x.url === it.url) && D.releaseMatchesFilm(it.parsed, film, P.normalizeTitle)) items.push(it);
      if (items.length) break;
    }
    return items;
  }

  async function aiStatusText() {
    if (!settings.aiLocal) return { text: "Analyse par mots-clés", tip: "L'IA locale est désactivée dans les réglages de l'extension." };
    let status = "unsupported";
    try {
      status = (await bgCall({ type: "cpbx:ai-status" })).status;
    } catch (e) {
      /* keywords */
    }
    if (status === "available") return { text: "✨ IA locale active", tip: "Votre phrase est analysée par Gemini Nano, l'IA intégrée à Chrome, sur votre ordinateur : rien n'est envoyé à un serveur.", ok: true };
    if (status === "downloadable" || status === "downloading")
      return { text: "IA locale à installer", tip: "Chrome peut télécharger son IA locale (Gemini Nano) : ouvrez le menu de l'extension Cpasbien+ et cliquez sur « Installer l'IA locale ». En attendant, la phrase est analysée par mots-clés." };
    return { text: "Analyse par mots-clés", tip: "L'IA locale de Chrome (Gemini Nano) n'est pas disponible sur ce navigateur ou cet ordinateur : la phrase est analysée par mots-clés, ce qui marche bien pour les prix, les histoires vraies et « comme <film> »." };
  }

  function setupDiscover(anchor) {
    const input = h("input", {
      type: "search",
      placeholder: "Ex. : histoire vraie oscarisée, film coréen primé comme Parasite, palme d'or années 2000…",
      "aria-label": "Décrire les films recherchés",
      enterkeyhint: "search",
    });
    const form = h("form", { class: "cpbx-disco-form" }, input, h("button", { type: "submit", class: "cpbx-btn cpbx-btn-primary" }, "Chercher"));
    const aiBadge = h("span", { class: "cpbx-disco-ai" });
    const presets = h(
      "div",
      { class: "cpbx-chips" },
      D.PRESETS.map((p) => h("button", { type: "button", class: "cpbx-chip", dataset: { cpbxDisco: "preset", q: p.query } }, p.label))
    );
    const status = h("div", { class: "cpbx-disco-status", "aria-live": "polite" });
    const intentRow = h("div", { class: "cpbx-chips cpbx-disco-intent" });
    const grid = h("div", { class: "cpbx-grid" });
    const more = h("button", { type: "button", class: "cpbx-btn cpbx-disco-more", dataset: { cpbxDisco: "more" }, hidden: true });
    const missingList = h("ul");
    const missingSum = h("summary");
    const missing = h("details", { class: "cpbx-disco-missing", hidden: true }, missingSum, missingList);
    const body = h(
      "div",
      { class: "cpbx-disco-body", hidden: true },
      form,
      h("div", { class: "cpbx-disco-row" }, presets, aiBadge),
      h("div", { class: "cpbx-disco-results" }, intentRow, status, grid, more, missing)
    );
    const toggle = h(
      "button",
      { type: "button", class: "cpbx-disco-toggle", dataset: { cpbxDisco: "toggle" }, "aria-expanded": "false" },
      h("b", null, "✨ Découvrir"),
      h("span", null, " des films primés, d'auteur, des histoires vraies, « comme Parasite »…")
    );
    const el = h("div", { class: "cpbx-section cpbx-discover" }, toggle, body);
    anchor.before(el);

    disco = {
      el,
      grid,
      cards: new Map(),
      order: 0,
      filters: { q: "", res: new Set(), lang: new Set(), sort: "site" },
      stats: null,
      run: 0,
      session: null,
      checked: 0,
      found: 0,
      missingCount: 0,
    };
    sections.push(disco);

    const open = (value) => {
      body.hidden = !value;
      toggle.setAttribute("aria-expanded", String(value));
      store.set({ discoverOpen: value }).catch(() => {});
      if (value && !aiBadge.dataset.done) {
        aiBadge.dataset.done = "1";
        aiStatusText().then((s) => {
          aiBadge.textContent = s.text;
          aiBadge.title = s.tip;
          aiBadge.classList.toggle("cpbx-ok", !!s.ok);
        });
      }
    };

    const setStatus = (text, kind) => {
      status.textContent = text || "";
      status.className = "cpbx-disco-status" + (kind ? " cpbx-" + kind : "");
    };

    const showMore = () => {
      more.hidden = !disco.session || disco.session.done;
      more.textContent = `Chercher ${DISCOVER_PAGE} films de plus`;
    };

    const addMissing = (film) => {
      disco.missingCount++;
      missing.hidden = false;
      missingSum.textContent = `${disco.missingCount} film${disco.missingCount > 1 ? "s" : ""} pas trouvé${disco.missingCount > 1 ? "s" : ""} sur le site`;
      const label = film.title + (film.year ? ` (${film.year})` : "");
      missingList.append(
        h(
          "li",
          null,
          film.wikipedia ? h("a", { href: film.wikipedia, target: "_blank", rel: "noopener noreferrer" }, label) : label,
          film.reason ? h("span", { class: "cpbx-muted" }, " — " + film.reason) : null
        )
      );
    };

    const addFilm = (film, items) => {
      const group = {
        key: "wd:" + film.id,
        title: film.title,
        altTitle: film.original && P.normalizeTitle(film.original) !== P.normalizeTitle(film.title) ? film.original : null,
        year: film.year,
        season: null,
        items,
        why: film.reason || "",
        wiki: film.wikipedia,
        order: disco.order++,
      };
      const card = buildCard(group);
      disco.cards.set(group, card);
      groupRefs.set(card, { group, section: disco });
      grid.append(card);
      if (posterObserver) posterObserver.observe(card);
    };

    async function searchPage() {
      const run = disco.run;
      more.hidden = true;
      setStatus("Recherche des films sur Wikidata…", "busy");
      let page;
      try {
        page = await disco.session.next(DISCOVER_PAGE);
      } catch (e) {
        if (run === disco.run) setStatus("Wikidata ne répond pas : " + e.message, "warn");
        showMore();
        return;
      }
      if (run !== disco.run) return;
      disco.checked += page.length;
      if (!page.length && !disco.found) return setStatus("Aucun film ne correspond sur Wikidata.", "warn");
      setStatus(`Recherche de ${page.length} films sur le site…`, "busy");
      // Searched in parallel (through the site's request queue), shown in Wikidata's order.
      const jobs = page.map((film) => findOnSite(film).catch(() => []));
      for (let k = 0; k < page.length; k++) {
        const items = await jobs[k];
        if (run !== disco.run) return;
        if (items.length) {
          disco.found++;
          addFilm(page[k], items);
        } else addMissing(page[k]);
      }
      setStatus(
        disco.found
          ? `${disco.found} film${disco.found > 1 ? "s" : ""} disponible${disco.found > 1 ? "s" : ""} sur le site (${disco.checked} vérifiés).`
          : `Aucun des ${disco.checked} premiers films n'est sur le site.`,
        disco.found ? null : "warn"
      );
      showMore();
    }

    async function runQuery(text) {
      text = text.trim();
      if (!text) return;
      input.value = text;
      open(true);
      writeSession(DISCOVER_KEY, text);
      const run = ++disco.run;
      Object.assign(disco, { session: null, checked: 0, found: 0, missingCount: 0 });
      disco.cards.clear();
      grid.replaceChildren();
      missingList.replaceChildren();
      missing.hidden = true;
      missing.open = false;
      more.hidden = true;
      intentRow.replaceChildren();
      setStatus(settings.aiLocal ? "Analyse de la demande…" : "", "busy");
      const { intent, by } = await understand(text);
      if (run !== disco.run) return;
      const chips = D.describeIntent(intent);
      intentRow.replaceChildren(
        h("span", { class: "cpbx-chips-label" }, by === "ai" ? "Compris par l'IA :" : "Compris :"),
        ...chips.map((c) => h("span", { class: "cpbx-badge" }, c))
      );
      if (!D.hasCriteria(intent)) return setStatus("Je n'ai pas compris la demande. Essayez un prix, « histoire vraie », un pays, une décennie ou « comme <titre de film> ».", "warn");
      setStatus("Recherche des films sur Wikidata…", "busy");
      let session;
      try {
        session = await D.discover(intent, wikidataCall);
      } catch (e) {
        if (run === disco.run) setStatus("Wikidata ne répond pas : " + e.message, "warn");
        return;
      }
      if (run !== disco.run) return;
      if (session.error) return setStatus(session.error, "warn");
      if (session.seedFilm) intentRow.append(h("span", { class: "cpbx-muted" }, ` (${session.seedFilm.title}${session.seedFilm.year ? ", " + session.seedFilm.year : ""})`));
      disco.session = session;
      await searchPage();
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      runQuery(input.value);
    });
    disco.actions = {
      toggle: () => open(body.hidden),
      preset: (btn) => runQuery(btn.dataset.q),
      more: () => searchPage(),
    };

    // Back to this page: show the same search again (the Wikidata part comes from the cache).
    const last = readSession(DISCOVER_KEY);
    if (last && navigationType() === "back_forward") runQuery(last);
    else
      store.get("discoverOpen").then((r) => {
        if (r.discoverOpen) open(true);
      });
  }

  clickHandlers.push((e) => {
    if (!disco) return;
    const btn = e.target.closest("[data-cpbx-disco]");
    if (!btn || !disco.el.contains(btn)) return;
    const action = disco.actions[btn.dataset.cpbxDisco];
    if (!action) return;
    e.preventDefault();
    action(btn);
  });

  /* ---------------- Click-jacking overlays ---------------- */
  // The site's ad scripts add an invisible full-screen <div> on top of everything:
  // the first click anywhere opens an ad. Neutralise those.
  function isClickTrap(el) {
    if (!(el instanceof HTMLElement) || el.closest(".cpbx-modal-backdrop") || el.children.length || el.textContent.trim()) return false;
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed" && cs.position !== "absolute") return false;
    if ((parseInt(cs.zIndex, 10) || 0) < 10000) return false;
    const r = el.getBoundingClientRect();
    const covers = r.width >= innerWidth * 0.5 && r.height >= innerHeight * 0.5;
    const transparent = cs.backgroundColor === "transparent" || /rgba\(.*,\s*0(\.0+)?\)$/.test(cs.backgroundColor) || parseFloat(cs.opacity) < 0.05;
    return covers && transparent && cs.backgroundImage === "none";
  }
  function killTraps(root) {
    for (const el of root.children) {
      if (isClickTrap(el)) {
        el.style.setProperty("display", "none", "important");
        el.style.setProperty("pointer-events", "none", "important");
      }
    }
  }
  function watchClickTraps() {
    killTraps(document.body);
    new MutationObserver((muts) => {
      if (muts.some((m) => m.addedNodes.length || m.type === "attributes")) killTraps(document.body);
    }).observe(document.body, { childList: true, subtree: false, attributes: true, attributeFilter: ["style"] });
  }

  /* ---------------- Scroll guard ---------------- */
  // The site's ad engine periodically injects things that can throw the page
  // back to the top. If a big upward jump happens without any user input,
  // put the user back where they were.
  function setupScrollGuard() {
    let lastY = window.scrollY;
    const mark = () => (lastUserInput = performance.now());
    for (const type of ["wheel", "keydown", "mousedown", "pointerdown", "touchstart", "touchmove"]) {
      window.addEventListener(type, mark, { capture: true, passive: true });
    }
    // Dragging the scrollbar: only mousedown fires at the start, so keep marking while a button is held.
    window.addEventListener("mousemove", (e) => e.buttons && mark(), { capture: true, passive: true });
    window.addEventListener(
      "scroll",
      () => {
        const y = window.scrollY;
        const userDriven = performance.now() - lastUserInput < 1500;
        if (!userDriven && !modalEl && lastY - y > 1000) {
          console.info("[Cpasbien+] remontée de page non demandée annulée", { de: lastY, vers: y });
          const target = lastY;
          window.scrollTo(0, target);
          return; // keep lastY
        }
        lastY = y;
      },
      { passive: true }
    );
  }

  /* ---------------- Known addresses (popup link) ---------------- */
  async function rememberAddresses(values) {
    try {
      const current = await store.get(Object.keys(values));
      const changed = Object.entries(values).filter(([k, v]) => current[k] !== v);
      if (changed.length) await store.set(Object.fromEntries(changed));
    } catch (e) {
      /* ignore */
    }
  }

  /* ---------------- Boot ---------------- */
  function injectCss() {
    if (document.getElementById("cpbx-style")) return;
    const style = document.createElement("style");
    style.id = "cpbx-style";
    style.textContent = globalThis.CPBX_CSS || "";
    (document.head || document.documentElement).append(style);
  }

  async function boot() {
    settings = await loadSettings();
    if (!settings.enabled) return;

    const wrapperTarget = window === window.top ? detectWrapper() : null;
    if (wrapperTarget) {
      // Remember this relay page and where it currently points to (used by the popup's "open the site" link).
      await rememberAddresses({ portalUrl: location.href, lastSite: new URL(wrapperTarget).origin });
      if (settings.escapeWrapper) location.replace(wrapperTarget);
      return;
    }
    if (!detectSite()) return;
    rememberAddresses({ lastSite: location.origin });

    shieldAll = !!settings.blockPopups;
    const root = document.documentElement;
    root.classList.add("cpbx-on");
    if (settings.theme === "light") root.classList.add("cpbx-light");
    if (settings.hideAds) root.classList.add("cpbx-noads");
    if (settings.hideSidebar) root.classList.add("cpbx-nosidebar");
    injectCss();
    if (settings.cardSize === "s") root.style.setProperty("--cpbx-card-w", "135px");
    if (settings.cardSize === "l") root.style.setProperty("--cpbx-card-w", "210px");

    if (settings.hideAds) watchClickTraps();
    setupScrollGuard();
    setupPosterObserver();
    const tables = [...document.querySelectorAll("table.table-corps")];
    const main = tables.length === 1;
    for (const t of tables) {
      const s = enhanceTable(t, { main });
      if (s) sections.push(s);
    }
    if (main && sections[0] && settings.infiniteScroll) setupInfiniteScroll(sections[0]);
    if (settings.discover && D && canMessage && sections[0]) setupDiscover(sections[0].el);
    pruneCache();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
