/* Styles injected only once the cpasbien site has been detected (never on other sites). */
(function (root) {
  "use strict";
  root.CPBX_CSS = String.raw`
:root.cpbx-on {
  --cpbx-bg: #0f1218;
  --cpbx-bg2: #171b24;
  --cpbx-card: #1c212c;
  --cpbx-card-hover: #242a37;
  --cpbx-border: #2b3240;
  --cpbx-text: #e8ebf1;
  --cpbx-muted: #9aa3b5;
  --cpbx-accent: #4fb0d8;
  --cpbx-accent2: #2c7fa3;
  --cpbx-green: #3ecf8e;
  --cpbx-red: #ef6b73;
  --cpbx-radius: 10px;
  --cpbx-font: system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, sans-serif;
}
:root.cpbx-on.cpbx-light {
  --cpbx-bg: #f3f5f9;
  --cpbx-bg2: #ffffff;
  --cpbx-card: #ffffff;
  --cpbx-card-hover: #f0f4fa;
  --cpbx-border: #dde2eb;
  --cpbx-text: #1c2230;
  --cpbx-muted: #5d6679;
  --cpbx-accent: #1f7fab;
  --cpbx-accent2: #1f7fab;
  --cpbx-green: #16a36a;
  --cpbx-red: #d14b54;
}

/* ---------- Site-wide restyle ---------- */
:root.cpbx-on, :root.cpbx-on body {
  background: var(--cpbx-bg) !important;
  color: var(--cpbx-text);
}
:root.cpbx-on body { font-family: var(--cpbx-font); }
:root.cpbx-on #conteneur {
  width: auto !important;
  max-width: 1480px !important;
  margin: 0 auto !important;
  padding: 0 16px !important;
  background: transparent !important;
  box-shadow: none !important;
  float: none !important;
}
:root.cpbx-on #header, :root.cpbx-on #menu {
  width: 100% !important;
}
:root.cpbx-on #centrer, :root.cpbx-on #centre {
  display: flex !important;
  flex-wrap: wrap;
  gap: 0 24px;
  align-items: flex-start;
  clear: both;
  width: 100% !important;
  border: 0 !important;
  background: transparent !important;
  float: none !important;
}
:root.cpbx-on #ariane { flex: 0 0 100%; }
:root.cpbx-on #gauche {
  flex: 1 1 0;
  min-width: 0;
  width: auto !important;
  float: none !important;
  background: transparent !important;
  color: var(--cpbx-text);
}
:root.cpbx-on #droite {
  flex: 0 0 210px;
  width: 210px !important;
  float: none !important;
  background: transparent !important;
}
:root.cpbx-on #droite h3 { width: 100% !important; margin-left: 0 !important; font-size: 21px !important; text-indent: 78px !important; background-size: cover !important; border-radius: 8px; }
:root.cpbx-on #droite .cover { float: none !important; text-align: center; margin: 0 0 14px !important; }
:root.cpbx-on #droite .cover img { border-radius: 8px; }
:root.cpbx-on #footer { clear: both; }
:root.cpbx-on .table-corps tr:nth-child(even) { background: transparent; }
:root.cpbx-on.cpbx-nosidebar #droite { display: none !important; }
:root.cpbx-on #gauche h3, :root.cpbx-on #gauche h2,
:root.cpbx-on #gauche h3 a, :root.cpbx-on #gauche h2 a,
:root.cpbx-on #gauche h4, :root.cpbx-on #droite h3 { color: var(--cpbx-text) !important; }
:root.cpbx-on #ariane, :root.cpbx-on #ariane a { color: var(--cpbx-muted) !important; background: transparent !important; }
:root.cpbx-on #footer { background: transparent !important; }
:root.cpbx-on #footer a { color: var(--cpbx-muted) !important; }
:root.cpbx-on #textefiche, :root.cpbx-on #infosficher, :root.cpbx-on #torrentsdesc {
  color: var(--cpbx-text) !important;
  background: transparent !important;
}
:root.cpbx-on #dernierstorrents, :root.cpbx-on #derniertorrent {
  float: none !important;
  width: auto !important;
  margin: 26px 0 8px !important;
  padding: 0 18px 12px !important;
  display: flow-root;
  color: var(--cpbx-text) !important;
  background: var(--cpbx-bg2) !important;
  border: 1px solid var(--cpbx-border) !important;
  border-radius: var(--cpbx-radius);
}
:root.cpbx-on #dernierstorrents #titre, :root.cpbx-on #derniertorrent #titre {
  width: auto !important;
  display: inline-block;
  color: var(--cpbx-text) !important;
  background: var(--cpbx-accent2) !important;
  border: 0 !important;
  border-radius: 6px;
}
:root.cpbx-on #dernierstorrents a, :root.cpbx-on #derniertorrent a,
:root.cpbx-on #trier a { color: var(--cpbx-muted) !important; }
:root.cpbx-on #dernierstorrents a:hover, :root.cpbx-on #derniertorrent a:hover,
:root.cpbx-on #trier a:hover { color: var(--cpbx-accent) !important; }
:root.cpbx-on #trier a[style*="color:#000"] { color: var(--cpbx-text) !important; }
:root.cpbx-on #trier { float: none !important; margin: 12px 0 0 !important; }
:root.cpbx-on #trier div[style*="background:#f6f6f6"] {
  margin-top: 14px !important;
  padding: 10px 14px !important;
  background: var(--cpbx-bg) !important;
  border: 1px solid var(--cpbx-border) !important;
  border-radius: 8px !important;
}
:root.cpbx-on #trier fieldset { border: 0 !important; padding: 0 !important; margin: 8px 0 0 !important; background: transparent !important; }
:root.cpbx-on #trier legend { color: var(--cpbx-muted); font-size: 12px; border: 0; margin: 0; width: auto; padding: 0; }
:root.cpbx-on #trier .row { display: flex; gap: 12px; margin: 0 !important; }
:root.cpbx-on #trier .col-xs-6 { width: auto !important; float: none !important; padding: 0 !important; }
:root.cpbx-on #trier .btn {
  color: var(--cpbx-text) !important;
  background: var(--cpbx-bg) !important;
  border: 1px solid var(--cpbx-border) !important;
  border-radius: 8px;
}
:root.cpbx-on .dropdown-menu { background: var(--cpbx-bg2) !important; border-color: var(--cpbx-border) !important; }
:root.cpbx-on .dropdown-menu a { color: var(--cpbx-text) !important; }
:root.cpbx-on #gauche > p:empty, :root.cpbx-on #gauche .sep2 { display: none !important; }
:root.cpbx-on #gauche h3 { float: none !important; margin-left: 0 !important; }
:root.cpbx-on .voirtout { float: none !important; margin: -6px 0 8px !important; }
:root.cpbx-on .pagination a { color: var(--cpbx-accent) !important; }

:root.cpbx-on #infosficher #titre {
  color: var(--cpbx-text) !important;
  background: var(--cpbx-accent2) !important;
  border: 0 !important;
  border-radius: 6px;
}
:root.cpbx-on .ligne0, :root.cpbx-on .ligne1 { background: transparent !important; }
:root.cpbx-on .ligne0 a, :root.cpbx-on .ligne1 a { color: var(--cpbx-accent) !important; }
:root.cpbx-on #bigcover img { border-radius: 8px; }

/* Ads & fake "VPN" warnings */
:root.cpbx-on.cpbx-noads #vpnvpn,
:root.cpbx-on.cpbx-noads a[href*="/ouvrir/"],
:root.cpbx-on.cpbx-noads img[src*="advert"],
:root.cpbx-on.cpbx-noads #droite > div[style*="text-align:center"],
:root.cpbx-on.cpbx-noads iframe:not([src^="/"]):not(.cpbx-keep),
:root.cpbx-on.cpbx-noads body > a[href*="/ad/"],
:root.cpbx-on.cpbx-noads body > div[style*="2147483647"]:empty,
:root.cpbx-on.cpbx-noads body > div:not([id]):not([class]):not([style]):empty { display: none !important; pointer-events: none !important; }

/* Original lists are hidden once replaced */
:root.cpbx-on table.table-corps.cpbx-replaced { display: none !important; }
:root.cpbx-on .voirtout { color: var(--cpbx-accent) !important; background: none !important; text-indent: 0 !important; }

/* ---------- Grid ---------- */
.cpbx-section {
  clear: both;
  font-family: var(--cpbx-font);
  color: var(--cpbx-text);
  margin: 14px 0 28px;
}
.cpbx-section *, .cpbx-modal-backdrop * { box-sizing: border-box; }
.cpbx-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
  margin: 0 0 14px;
  padding: 10px 12px;
  background: var(--cpbx-bg2);
  border: 1px solid var(--cpbx-border);
  border-radius: var(--cpbx-radius);
  position: sticky;
  top: 0;
  z-index: 50;
}
.cpbx-toolbar input[type="search"] {
  flex: 1 1 200px;
  min-width: 140px;
  height: 32px;
  padding: 0 10px;
  font: inherit;
  font-size: 14px;
  color: var(--cpbx-text);
  background: var(--cpbx-bg);
  border: 1px solid var(--cpbx-border);
  border-radius: 8px;
  outline: none;
}
.cpbx-toolbar input[type="search"]:focus { border-color: var(--cpbx-accent); }
.cpbx-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.cpbx-chips-label { font-size: 12px; color: var(--cpbx-muted); margin-right: 2px; }
.cpbx-chip {
  height: 28px;
  padding: 0 10px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cpbx-muted);
  background: transparent;
  border: 1px solid var(--cpbx-border);
  border-radius: 999px;
  cursor: pointer;
}
.cpbx-chip:hover { color: var(--cpbx-text); border-color: var(--cpbx-muted); }
.cpbx-chip[aria-pressed="true"] { color: #fff; background: var(--cpbx-accent2); border-color: var(--cpbx-accent2); }
.cpbx-toolbar select {
  height: 32px;
  padding: 0 8px;
  font: inherit;
  font-size: 13px;
  color: var(--cpbx-text);
  background: var(--cpbx-bg);
  border: 1px solid var(--cpbx-border);
  border-radius: 8px;
}
.cpbx-stats { font-size: 12px; color: var(--cpbx-muted); margin-left: auto; white-space: nowrap; }

.cpbx-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(var(--cpbx-card-w, 168px), 1fr));
  gap: 18px 16px;
}
.cpbx-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: var(--cpbx-text) !important;
  text-decoration: none !important;
  background: var(--cpbx-card);
  border: 1px solid var(--cpbx-border);
  border-radius: var(--cpbx-radius);
  overflow: hidden;
  cursor: pointer;
  transition: transform .15s ease, box-shadow .15s ease, background .15s ease;
}
.cpbx-card:hover, .cpbx-card:focus-visible {
  transform: translateY(-3px);
  background: var(--cpbx-card-hover);
  box-shadow: 0 10px 24px rgba(0,0,0,.35);
  outline: none;
}
.cpbx-card[hidden] { display: none; }
.cpbx-poster {
  position: relative;
  aspect-ratio: 2 / 3;
  background: var(--cpbx-ph, #2a3140);
  overflow: hidden;
}
.cpbx-poster img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity .25s ease;
}
.cpbx-poster img.cpbx-loaded { opacity: 1; }
.cpbx-ph {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 14px;
  text-align: center;
  color: rgba(255,255,255,.92);
  font-weight: 700;
  font-size: 15px;
  line-height: 1.25;
  text-shadow: 0 1px 2px rgba(0,0,0,.4);
  overflow-wrap: anywhere;
}
.cpbx-ph-initials { font-size: 42px; opacity: .35; margin-bottom: 8px; letter-spacing: 2px; }
.cpbx-loading .cpbx-ph::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.08) 50%, transparent 70%);
  background-size: 200% 100%;
  animation: cpbx-shimmer 1.2s linear infinite;
}
@keyframes cpbx-shimmer { from { background-position: 150% 0; } to { background-position: -50% 0; } }
.cpbx-pill {
  position: absolute;
  z-index: 2;
  padding: 3px 7px;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.2;
  color: #fff;
  background: rgba(10,12,18,.78);
  border-radius: 6px;
  backdrop-filter: blur(4px);
}
.cpbx-pill-count { top: 8px; left: 8px; background: rgba(44,127,163,.92); }
.cpbx-pill-seeds { top: 8px; right: 8px; }
.cpbx-pill-seeds b { color: var(--cpbx-green); }
.cpbx-pill-new { bottom: 8px; left: 8px; background: rgba(239,107,115,.92); }
.cpbx-info { padding: 9px 10px 11px; display: flex; flex-direction: column; gap: 4px; flex: 1; }
.cpbx-title {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.3;
  color: var(--cpbx-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.cpbx-sub {
  font-size: 12px;
  color: var(--cpbx-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cpbx-badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: auto; padding-top: 4px; }
.cpbx-badge {
  display: inline-block;
  padding: 2px 6px;
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: .2px;
  color: var(--cpbx-muted);
  border: 1px solid var(--cpbx-border);
  border-radius: 5px;
  white-space: nowrap;
}
.cpbx-badge-res { color: var(--cpbx-accent); border-color: currentColor; }
.cpbx-badge-4k { color: #d9a7ff; border-color: currentColor; }
.cpbx-badge-lang { color: var(--cpbx-text); }
.cpbx-badge-hdr { color: #ffd166; border-color: currentColor; }

.cpbx-more {
  display: flex;
  justify-content: center;
  padding: 22px 0 6px;
  font-size: 13px;
  color: var(--cpbx-muted);
}
.cpbx-more button {
  padding: 8px 18px;
  font: inherit;
  font-weight: 600;
  color: #fff;
  background: var(--cpbx-accent2);
  border: 0;
  border-radius: 8px;
  cursor: pointer;
}
.cpbx-empty { padding: 30px; text-align: center; color: var(--cpbx-muted); grid-column: 1 / -1; }

/* ---------- Modal ---------- */
.cpbx-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 5vh 16px;
  overflow-y: auto;
  background: rgba(5,7,12,.72);
  backdrop-filter: blur(3px);
  font-family: var(--cpbx-font);
  animation: cpbx-fade .15s ease;
}
@keyframes cpbx-fade { from { opacity: 0; } to { opacity: 1; } }
.cpbx-modal {
  position: relative;
  width: min(1020px, 100%);
  color: var(--cpbx-text);
  background: var(--cpbx-bg2);
  border: 1px solid var(--cpbx-border);
  border-radius: 14px;
  box-shadow: 0 30px 80px rgba(0,0,0,.55);
  overflow: hidden;
}
.cpbx-modal-hero {
  position: relative;
  display: flex;
  gap: 22px;
  padding: 24px;
  overflow: hidden;
}
.cpbx-modal-bg {
  position: absolute;
  inset: -40px;
  background-size: cover;
  background-position: center;
  filter: blur(36px) brightness(.45) saturate(1.2);
  opacity: .9;
  z-index: 0;
}
:root.cpbx-light .cpbx-modal-bg { filter: blur(36px) brightness(1.1) saturate(1.1); opacity: .35; }
.cpbx-modal-hero > *:not(.cpbx-modal-bg) { position: relative; z-index: 1; }
.cpbx-modal-poster {
  flex: 0 0 200px;
  width: 200px;
  aspect-ratio: 2 / 3;
  border-radius: 10px;
  overflow: hidden;
  background: var(--cpbx-ph, #2a3140);
  box-shadow: 0 10px 30px rgba(0,0,0,.45);
  position: relative;
}
.cpbx-modal-poster img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cpbx-modal-meta { min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.cpbx-modal-meta h2 { margin: 0; font-size: 26px; line-height: 1.15; font-weight: 750; color: var(--cpbx-text); }
.cpbx-modal-alt { font-size: 15px; color: var(--cpbx-muted); }
.cpbx-modal-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.cpbx-modal-desc { font-size: 14px; line-height: 1.55; color: var(--cpbx-text); opacity: .92; max-width: 70ch; }
.cpbx-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 3;
  width: 34px;
  height: 34px;
  font-size: 22px;
  line-height: 1;
  color: #fff;
  background: rgba(0,0,0,.45);
  border: 0;
  border-radius: 50%;
  cursor: pointer;
}
.cpbx-close:hover { background: rgba(0,0,0,.7); }
.cpbx-variants-wrap { padding: 6px 18px 20px; overflow-x: auto; }
.cpbx-search-status { text-transform: none; letter-spacing: 0; font-weight: 500; }
.cpbx-badge-found { color: var(--cpbx-green); border-color: currentColor; }
tr.cpbx-found td { background: rgba(62,207,142,.05); }
.cpbx-trailer-wrap { padding: 10px 24px 4px; }
.cpbx-trailer-wrap[hidden] { display: none; }
.cpbx-trailer-box { max-width: 720px; }
.cpbx-trailer, .cpbx-trailer-frame {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border: 0;
  border-radius: 10px;
  overflow: hidden;
  background: #000 center / cover no-repeat;
}
.cpbx-trailer { position: relative; padding: 0; cursor: pointer; }
.cpbx-trailer::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 55%, rgba(0,0,0,.75)); }
.cpbx-play {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 50%;
  width: 72px;
  height: 50px;
  margin: -25px 0 0 -36px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: #fff;
  background: rgba(220, 30, 30, .92);
  border-radius: 14px;
  transition: transform .15s ease;
}
.cpbx-trailer:hover .cpbx-play { transform: scale(1.08); }
.cpbx-trailer-title {
  position: absolute;
  z-index: 1;
  left: 14px;
  right: 14px;
  bottom: 12px;
  font-size: 14px;
  font-weight: 650;
  color: #fff;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cpbx-trailer-link { display: inline-block; margin-top: 6px; font-size: 12.5px; color: var(--cpbx-muted) !important; }
.cpbx-variants-title { margin: 10px 6px 10px; font-size: 13px; font-weight: 700; color: var(--cpbx-muted); text-transform: uppercase; letter-spacing: .6px; }
table.cpbx-variants { width: 100%; border-collapse: collapse; font-size: 13px; }
table.cpbx-variants th {
  padding: 6px 8px;
  text-align: left;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--cpbx-muted);
  text-transform: uppercase;
  letter-spacing: .4px;
  border-bottom: 1px solid var(--cpbx-border);
  white-space: nowrap;
}
table.cpbx-variants td { padding: 9px 8px; border-bottom: 1px solid var(--cpbx-border); vertical-align: middle; color: var(--cpbx-text); }
table.cpbx-variants tr:last-child td { border-bottom: 0; }
table.cpbx-variants tr:hover td { background: var(--cpbx-card-hover); }
.cpbx-v-ep { font-weight: 700; white-space: nowrap; }
.cpbx-v-badges { display: flex; flex-wrap: wrap; gap: 4px; }
.cpbx-v-name { font-size: 11.5px; color: var(--cpbx-muted); word-break: break-all; margin-top: 4px; }
.cpbx-num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.cpbx-seed { color: var(--cpbx-green) !important; font-weight: 700; }
.cpbx-leech { color: var(--cpbx-red) !important; }
.cpbx-actions { white-space: nowrap; text-align: right; }
.cpbx-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  margin-left: 6px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 650;
  text-decoration: none !important;
  color: var(--cpbx-text) !important;
  background: transparent;
  border: 1px solid var(--cpbx-border);
  border-radius: 7px;
  cursor: pointer;
}
.cpbx-btn:hover { border-color: var(--cpbx-muted); }
.cpbx-btn-primary { color: #fff !important; background: var(--cpbx-accent2); border-color: var(--cpbx-accent2); }
.cpbx-btn-primary:hover { filter: brightness(1.12); border-color: var(--cpbx-accent2); }
.cpbx-btn[aria-disabled="true"] { opacity: .5; pointer-events: none; }
.cpbx-best td:first-child { box-shadow: inset 3px 0 0 var(--cpbx-green); }
:root.cpbx-modal-open, :root.cpbx-modal-open body { overflow: hidden !important; }

/* ---------- Découvrir ---------- */
.cpbx-discover {
  margin: 10px 0 16px;
  background: var(--cpbx-bg2);
  border: 1px solid var(--cpbx-border);
  border-radius: var(--cpbx-radius);
}
.cpbx-disco-toggle {
  display: block;
  width: 100%;
  padding: 11px 14px;
  font: inherit;
  font-size: 14px;
  text-align: left;
  color: var(--cpbx-muted);
  background: transparent;
  border: 0;
  border-radius: var(--cpbx-radius);
  cursor: pointer;
}
.cpbx-disco-toggle b { color: var(--cpbx-text); }
.cpbx-disco-toggle:hover { background: var(--cpbx-card-hover); }
.cpbx-disco-toggle::after { content: "▾"; float: right; }
.cpbx-disco-toggle[aria-expanded="true"]::after { content: "▴"; }
.cpbx-disco-body { padding: 0 14px 14px; }
.cpbx-disco-body[hidden] { display: none; }
.cpbx-disco-form { display: flex; gap: 8px; margin: 0 0 10px; }
.cpbx-disco-form input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 12px;
  font: inherit;
  font-size: 14px;
  color: var(--cpbx-text);
  background: var(--cpbx-bg);
  border: 1px solid var(--cpbx-border);
  border-radius: 8px;
  outline: none;
}
.cpbx-disco-form input:focus { border-color: var(--cpbx-accent); }
.cpbx-disco-form .cpbx-btn { height: 36px; margin: 0; }
.cpbx-disco-row { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; justify-content: space-between; }
.cpbx-disco-ai {
  font-size: 12px;
  color: var(--cpbx-muted);
  padding: 3px 9px;
  border: 1px dashed var(--cpbx-border);
  border-radius: 999px;
  cursor: help;
}
.cpbx-disco-ai:empty { display: none; }
.cpbx-disco-ai.cpbx-ok { color: var(--cpbx-accent); border-style: solid; border-color: var(--cpbx-accent2); }
.cpbx-disco-results:not(:has(.cpbx-badge, .cpbx-card, li, .cpbx-disco-status:not(:empty))) { display: none; }
.cpbx-disco-results { margin-top: 12px; }
.cpbx-disco-intent { margin-bottom: 6px; }
.cpbx-disco-intent:empty { display: none; }
.cpbx-disco-status { font-size: 13px; color: var(--cpbx-muted); margin: 4px 0 12px; }
.cpbx-disco-status:empty { display: none; }
.cpbx-disco-status.cpbx-busy::before {
  content: "";
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 8px;
  border: 2px solid var(--cpbx-accent);
  border-right-color: transparent;
  border-radius: 50%;
  vertical-align: -1px;
  animation: cpbx-spin .8s linear infinite;
}
.cpbx-disco-status.cpbx-warn { color: #e0a450; }
@keyframes cpbx-spin { to { transform: rotate(360deg); } }
.cpbx-disco-more { display: block; margin: 14px auto 0; }
.cpbx-disco-more[hidden] { display: none; }
.cpbx-disco-missing { margin-top: 14px; font-size: 13px; color: var(--cpbx-muted); }
.cpbx-disco-missing[hidden] { display: none; }
.cpbx-disco-missing summary { cursor: pointer; }
.cpbx-disco-missing ul { margin: 8px 0 0; padding-left: 20px; columns: 2 280px; }
.cpbx-disco-missing li { margin: 2px 0; break-inside: avoid; }
.cpbx-disco-missing a { color: var(--cpbx-accent) !important; }
.cpbx-muted { color: var(--cpbx-muted); }
.cpbx-why {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--cpbx-accent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cpbx-modal-why { margin: 4px 0 8px; font-size: 13px; color: var(--cpbx-accent); }
.cpbx-modal-why a { color: var(--cpbx-accent) !important; text-decoration: underline !important; }

@media (max-width: 700px) {
  :root.cpbx-on #droite { display: none !important; }
  .cpbx-grid { --cpbx-card-w: 130px; gap: 12px 10px; }
  .cpbx-modal-hero { flex-direction: column; align-items: center; text-align: center; }
  .cpbx-modal-tags { justify-content: center; }
  .cpbx-modal-poster { flex-basis: auto; width: 160px; }
  .cpbx-v-name { display: none; }
}
`;
})(globalThis);
