/*
 * Release-name parser.
 *
 * Turns names like
 *   "How.To.Rob.A.Bank.2026.PROPER.MULTi.VF2.2160p.DV.HDR.AMZN.WEB-DL.DDP5.1.H265-dAv (Comment braquer une banque)"
 * into structured data (clean title, year, season, quality, language…) and a
 * grouping key, so that every torrent of the same film ends up in one card.
 *
 * Works both as a content script (exposes globalThis.CPBX_Parser) and as a
 * CommonJS module (for the Node tests).
 */
(function (root) {
  "use strict";

  const RESOLUTIONS = [
    { re: /^(2160p|4k|uhd)$/i, label: "4K", rank: 4 },
    { re: /^1080p?$/i, label: "1080p", rank: 3 },
    { re: /^720p?$/i, label: "720p", rank: 2 },
    { re: /^(480p|576p)$/i, label: "SD", rank: 1 },
  ];

  const SOURCES = [
    { re: /^web-?dl$/i, label: "WEB-DL" },
    { re: /^web-?rip$/i, label: "WEBRip" },
    { re: /^web$/i, label: "WEB" },
    { re: /^(blu-?ray|bdrip|brrip|bd)$/i, label: "BluRay" },
    { re: /^remux$/i, label: "REMUX" },
    { re: /^hdlight$/i, label: "HDLight" },
    { re: /^hdtv$/i, label: "HDTV" },
    { re: /^(dvdrip|dvd|dvdscr|dvd-r)$/i, label: "DVDRip" },
    { re: /^(cam|hdcam|ts|telesync|hdts)$/i, label: "CAM" },
  ];

  // Order matters: first match wins for the "main" language label.
  const LANGUAGES = [
    { re: /^multi$/i, label: "MULTI" },
    { re: /^truefrench$/i, label: "TRUEFRENCH" },
    { re: /^vff$/i, label: "VFF" },
    { re: /^vf2$/i, label: "VF2" },
    { re: /^vfq$/i, label: "VFQ" },
    { re: /^vfi$/i, label: "VFI" },
    { re: /^vof$/i, label: "VOF" },
    { re: /^vf$/i, label: "VF" },
    { re: /^(french|fr)$/i, label: "FRENCH" },
    { re: /^vostfr$/i, label: "VOSTFR" },
    { re: /^(subfrench|vost)$/i, label: "VOSTFR" },
    { re: /^vo$/i, label: "VO" },
  ];

  const CODECS = [
    { re: /^(x265|h\.?265|hevc)$/i, label: "x265" },
    { re: /^(x264|h\.?264|avc)$/i, label: "x264" },
    { re: /^av1$/i, label: "AV1" },
  ];

  // Tokens that mark the end of the title part of a release name.
  const STOP_TOKENS = new Set(
    (
      "french truefrench multi multi-vf vff vf2 vfq vfi vof vf vostfr vost subfrench vo " +
      "2160p 1080p 1080 720p 720 480p 576p 4k uhd hdr hdr10 dv " +
      "web web-dl webdl webrip web-rip bluray blu-ray bdrip brrip remux hdlight hdtv dvdrip dvd dvdscr cam hdcam ts " +
      "x264 x265 h264 h265 hevc av1 " +
      "proper repack internal limited extended unrated uncut remastered " +
      "integrale intégrale complete complète " +
      "amzn nf dsnp hmax atvp ctv"
    ).split(/\s+/)
  );

  const FILE_EXT = /\.(mkv|mp4|avi|mov|wmv|m4v|ts|iso|rar|zip|epub|pdf|mp3|flac)$/i;

  function stripAccents(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  /** Normalised string used for comparing titles ("The.Devil.s.Hour" == "The Devils Hour"). */
  function normalizeTitle(s) {
    return stripAccents(String(s || ""))
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "");
  }

  function tidyWords(words) {
    return words
      .join(" ")
      .replace(/\s+/g, " ")
      .replace(/\s*[-:]\s*$/, "")
      .replace(/^\s*[-:]\s*/, "")
      .trim();
  }

  function matchList(list, token) {
    for (const item of list) if (item.re.test(token)) return item;
    return null;
  }

  /**
   * @param {string} raw release name as displayed on the site
   * @returns {{
   *   raw:string, title:string, altTitle:string|null, year:number|null,
   *   season:number|null, episode:number|null, resolution:string|null, resolutionRank:number,
   *   source:string|null, languages:string[], codec:string|null, hdr:boolean,
   *   groupKey:string, baseKey:string
   * }}
   */
  function parseRelease(raw) {
    let name = String(raw || "").trim();
    let altTitle = null;

    // "(Comment braquer une banque)" at the end = French title.
    const alt = name.match(/\s*\(([^()]+)\)\s*$/);
    if (alt && !/^(19|20)\d{2}$/.test(alt[1].trim())) {
      altTitle = alt[1].trim();
      name = name.slice(0, alt.index).trim();
    }

    name = name.replace(FILE_EXT, "");
    // Release group at the end ("-NOTAG"), only when the name is dot-separated.
    const dotted = (name.match(/\./g) || []).length >= 2 && !/\s/.test(name);
    let body = dotted ? name.replace(/-[A-Za-z0-9]+$/, "") : name;

    // Split into tokens. Dot names: split on dots/underscores/spaces. Keep hyphens in words.
    const tokens = body
      .replace(/[._]+/g, " ")
      .split(/\s+/)
      .filter(Boolean);

    let year = null;
    let season = null;
    let episode = null;
    let titleEnd = tokens.length;
    let resolution = null;
    let resolutionRank = 0;
    let source = null;
    let codec = null;
    let hdr = false;
    const languages = [];

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      const lower = stripAccents(t.toLowerCase());

      // Season / episode: S01, S01E02, S1E2, S01E01E02, "Saison 2"
      const se = t.match(/^S(\d{1,2})(?:E(\d{1,3}))?(?:E\d{1,3})*$/i);
      if (se) {
        if (season === null) season = parseInt(se[1], 10);
        if (episode === null && se[2]) episode = parseInt(se[2], 10);
        if (i < titleEnd) titleEnd = i;
        continue;
      }
      if (/^saison$/i.test(t) && /^\d{1,2}$/.test(tokens[i + 1] || "")) {
        if (season === null) season = parseInt(tokens[i + 1], 10);
        if (i < titleEnd) titleEnd = i;
        continue;
      }

      // Year (not as the very first token: "1917", "2012" are titles).
      const y = t.match(/^\(?((?:19|20)\d{2})\)?$/);
      if (y && i > 0) {
        const yy = parseInt(y[1], 10);
        if (yy >= 1900 && yy <= 2100) {
          // Keep the last plausible year before tags, but a year after tags also counts
          // ("Spider-Man TRUEFRENCH WEBRIP 2026").
          if (year === null || i < titleEnd) year = yy;
          if (i < titleEnd) titleEnd = i;
          continue;
        }
      }

      const r = matchList(RESOLUTIONS, t);
      if (r && i > 0) {
        if (r.rank > resolutionRank) {
          resolution = r.label;
          resolutionRank = r.rank;
        }
        if (i < titleEnd) titleEnd = i;
        continue;
      }
      const s = matchList(SOURCES, t);
      if (s && i > 0) {
        if (!source) source = s.label;
        if (i < titleEnd) titleEnd = i;
        continue;
      }
      const l = matchList(LANGUAGES, t);
      if (l && i > 0) {
        if (!languages.includes(l.label)) languages.push(l.label);
        if (i < titleEnd) titleEnd = i;
        continue;
      }
      const c = matchList(CODECS, t);
      if (c && i > 0) {
        if (!codec) codec = c.label;
        if (i < titleEnd) titleEnd = i;
        continue;
      }
      if (/^(hdr|hdr10\+?|dv|dovi)$/i.test(t) && i > 0) {
        hdr = true;
        if (i < titleEnd) titleEnd = i;
        continue;
      }
      if (STOP_TOKENS.has(lower) && i > 0) {
        if (i < titleEnd) titleEnd = i;
      }
    }

    // "H264" etc. hidden in names like "DDP5.1.H265" are already handled; also catch "WEB-DL" split cases.
    if (!source && /web[ .-]?dl/i.test(body)) source = "WEB-DL";
    if (!codec && /[xh]\.?265|hevc/i.test(body)) codec = "x265";
    if (!codec && /[xh]\.?264/i.test(body)) codec = "x264";

    let titleWords = tokens.slice(0, Math.max(titleEnd, 1));
    // "Projet dernière chance - Project Hail Mary": keep it as is, it's the site's own title.
    let title = tidyWords(titleWords);
    if (!title) title = name;
    if (dotted) {
      // Dots replaced apostrophes: "The.Devil.s.Hour", "L.Incroyable.Hulk".
      title = title
        .replace(/(\p{L}) s(?= |$)/gu, "$1's")
        .replace(/(^| )([LDJldj]) (?=[AEIOUYHÉÈÊÂÎÔaeiouyhéèêâîô])/g, "$1$2'");
    }

    // Make all-lowercase / all-uppercase titles look nicer.
    if (title === title.toLowerCase() || title === title.toUpperCase()) {
      title = title.toLowerCase().replace(/(^|\s|-)(\p{L})/gu, (m, p, ch) => p + ch.toUpperCase());
    }

    const norm = normalizeTitle(title);
    const seasonPart = season !== null ? "s" + season : "";
    const baseKey = norm + "|" + seasonPart;
    const groupKey = baseKey + "|" + (year || "");

    return {
      raw: String(raw || ""),
      title,
      altTitle,
      year,
      season,
      episode,
      resolution,
      resolutionRank,
      source,
      languages,
      codec,
      hdr,
      baseKey,
      groupKey,
    };
  }

  /** "669.14 MB" -> bytes (approx.), for sorting. */
  function parseSize(text) {
    const m = String(text || "").match(/([\d.,]+)\s*(B|KB|MB|GB|TB|Ko|Mo|Go|To)/i);
    if (!m) return 0;
    const n = parseFloat(m[1].replace(",", "."));
    const unit = m[2].toUpperCase().replace("O", "B");
    const mult = { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 }[unit] || 1;
    return Math.round(n * mult);
  }

  /**
   * Incremental grouper: items can be added in several batches (infinite scroll)
   * and still join the right group. Groups without a year merge with a group of
   * the same title/season that has one.
   */
  class Grouper {
    constructor() {
      this.groups = new Map(); // groupKey -> group
      this.byBase = new Map(); // baseKey -> Set(group)
      this.byName = new Map(); // "normalised title or French title|year" -> group (films only)
    }

    /** Title + French title keys of a film release; empty for series or when the year is unknown. */
    static nameKeys(p) {
      if (p.season !== null || !p.year) return [];
      const keys = [normalizeTitle(p.title)];
      if (p.altTitle) keys.push(normalizeTitle(p.altTitle));
      return [...new Set(keys)].filter((k) => k.length >= 3).map((k) => k + "|" + p.year);
    }

    /** @returns {{group:object, created:boolean}} */
    add(item) {
      const p = item.parsed;
      let group = this.groups.get(p.groupKey);
      if (!group) {
        const siblings = this.byBase.get(p.baseKey);
        if (siblings && siblings.size) {
          if (!p.year) {
            // No year: join the most populated sibling.
            group = [...siblings].sort((a, b) => b.items.length - a.items.length)[0];
          } else {
            // We have a year: adopt a sibling that has none.
            group = [...siblings].find((g) => !g.year) || null;
            if (group) {
              this.groups.delete(group.key);
              group.year = p.year;
              group.key = p.groupKey;
              this.groups.set(group.key, group);
            }
          }
        }
      }
      if (!group) {
        // Same film released under its original and its French title
        // ("Avatar Fire And Ash (Avatar : De feu et de cendres)" / "Avatar : De feu et de cendres").
        // Films only, same year required: for series the text in brackets is not always a translation.
        for (const k of Grouper.nameKeys(p)) {
          group = this.byName.get(k) || null;
          if (group) break;
        }
      }
      let created = false;
      if (!group) {
        group = {
          key: p.groupKey,
          baseKey: p.baseKey,
          title: p.title,
          altTitle: p.altTitle,
          year: p.year,
          season: p.season,
          items: [],
        };
        this.groups.set(group.key, group);
        if (!this.byBase.has(p.baseKey)) this.byBase.set(p.baseKey, new Set());
        this.byBase.get(p.baseKey).add(group);
        created = true;
      }
      if (!group.altTitle && p.altTitle) group.altTitle = p.altTitle;
      if (!group.items.some((it) => it.url === item.url)) group.items.push(item);
      for (const k of Grouper.nameKeys(p)) if (!this.byName.has(k)) this.byName.set(k, group);
      return { group, created };
    }
  }

  const api = { parseRelease, parseSize, normalizeTitle, Grouper };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CPBX_Parser = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
