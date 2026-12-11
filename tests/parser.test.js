"use strict";
// Run with: npm test   (node --test, no dependency)
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseRelease, parseSize, normalizeTitle, Grouper } = require("../extension/src/parser.js");

test("film release name", () => {
  const p = parseRelease("How.To.Rob.A.Bank.2026.PROPER.MULTi.VF2.2160p.DV.HDR.AMZN.WEB-DL.DDP5.1.H265-dAv (Comment braquer une banque)");
  assert.equal(p.title, "How To Rob A Bank");
  assert.equal(p.altTitle, "Comment braquer une banque");
  assert.equal(p.year, 2026);
  assert.equal(p.resolution, "4K");
  assert.equal(p.source, "WEB-DL");
  assert.deepEqual(p.languages, ["MULTI", "VF2"]);
  assert.equal(p.codec, "x265");
  assert.equal(p.hdr, true);
  assert.equal(p.season, null);
});

test("site-style title (spaces, year at the end)", () => {
  const p = parseRelease("Spider-Man : Brand New Day TRUEFRENCH WEBRIP 2026");
  assert.equal(p.title, "Spider-Man : Brand New Day");
  assert.equal(p.year, 2026);
  assert.deepEqual(p.languages, ["TRUEFRENCH"]);
});

test("series: season and episode", () => {
  const p = parseRelease("Watson.S02e14.Vff.Web.Eac3.5.1.H264");
  assert.equal(p.title, "Watson");
  assert.equal(p.season, 2);
  assert.equal(p.episode, 14);
  const pack = parseRelease("Dune.Prophecy.S01.MULTi.2160p.WEBRiP.DV.HDR.AV1-BTT");
  assert.equal(pack.season, 1);
  assert.equal(pack.episode, null);
  assert.equal(pack.codec, "AV1");
});

test("apostrophes restored in dotted names", () => {
  assert.equal(parseRelease("The.Devil.s.Hour.S03.MULTi.VFF.1080p.WEB-BYOR").title, "The Devil's Hour");
  assert.equal(parseRelease("L.Incroyable.Hulk.2008.MULTI.VFF.BluRay.1080p-NOTAG").title, "L'Incroyable Hulk");
});

test("numeric titles are kept", () => {
  const p = parseRelease("1917.2019.MULTi.1080p.BluRay.x264-NOTAG");
  assert.equal(p.title, "1917");
  assert.equal(p.year, 2019);
});

test("words like 'Final' do not cut the title", () => {
  assert.equal(parseRelease("Europe.The.Final.Countdown.1986.FLAC-NOTAG").title, "Europe The Final Countdown");
});

test("normalizeTitle ignores accents, case and punctuation", () => {
  assert.equal(normalizeTitle("Tombé du Ciel"), normalizeTitle("Tombe.Du.Ciel"));
  assert.equal(normalizeTitle("Spider-Man"), normalizeTitle("Spider.Man"));
});

test("parseSize", () => {
  assert.equal(parseSize("669.14 MB"), 669140000);
  assert.equal(parseSize("4.42 GB"), 4420000000);
  assert.equal(parseSize(""), 0);
});

function group(names) {
  const g = new Grouper();
  names.forEach((name, i) => g.add({ url: "u" + i, parsed: parseRelease(name) }));
  return [...g.groups.values()];
}

test("grouping: versions of the same film end up together", () => {
  const groups = group([
    "The.Raid.2026.French.WEBRIP-NOTAG",
    "The.Raid.2026.FRENCH.1080p.WEB.H264-SUPERFLU",
    "The.Raid.2026.French.720P.WEBRIP-NOTAG",
    "Tombe.Du.Ciel.2026.French.WEBRIP-NOTAG",
    "Spider-Man.Brand.New.Day.2026.MULTi.TRUEFRENCH.2160p.WEB-DL.H265-Slay3R",
    "Spider.Man.Brand.New.Day.2026.Multi.Vf2.720P.WEBRIP-NOTAG",
  ]);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].items.length, 3);
  assert.equal(groups[2].items.length, 2);
});

test("grouping: remakes with different years stay apart", () => {
  const groups = group(["Dune.2021.FRENCH.720p.BluRay.x264-EXTREME", "Dune.1984.MULTI.1080p.BluRay.x264-NOTAG"]);
  assert.equal(groups.length, 2);
});

test("grouping: a release without year joins the one with a year", () => {
  const groups = group([
    "The.December.Breeze.2026.S01.MULTi.VFF.1080p.WEB-FRQC (Les Brises de décembre)",
    "The.December.Breeze.S01.Vff.Web.Eac3.5.1.X264 (Les Brises de décembre)",
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].year, 2026);
  // …and the other way round
  const rev = group(["The.December.Breeze.S01.Vff.Web.X264", "The.December.Breeze.2026.S01.MULTi.1080p.WEB-FRQC"]);
  assert.equal(rev.length, 1);
  assert.equal(rev[0].year, 2026);
});

test("grouping: episodes of a season are grouped, seasons are not", () => {
  const groups = group([
    "Watson.S02e14.Vff.Web.Eac3.5.1.H264",
    "Watson.S02e13.Vff.Web.Eac3.5.1.H264",
    "Watson.S01e01.Vff.Web.Eac3.5.1.H264",
  ]);
  assert.equal(groups.length, 2);
});

test("grouping: original title and French title of the same film are merged", () => {
  const groups = group([
    "Avatar.Fire.And.Ash.2025.MULTi.TRUEFRENCH.1080p.WEB.H264-SUPPLY (Avatar : De feu et de cendres)",
    "Avatar : De feu et de cendres TRUEFRENCH WEBRIP 2025",
    "Ready.Or.Not.2.2026.MULTi.1080p.WEB.H264-SUPPLY (Wedding Nightmare : Deuxieme partie)",
    "Ready.or.Not.2.Here.I.Come.2026.MULTi.VF2.1080p.WEB.H264-FW (Wedding Nightmare : Deuxieme partie)",
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[1].items.length, 2);
});

test("grouping: French title merge needs the same year", () => {
  const groups = group([
    "Dune.2021.MULTi.1080p.BluRay.x264-NOTAG (Dune)",
    "Dune.1984.MULTi.1080p.BluRay.x264-NOTAG (Dune)",
  ]);
  assert.equal(groups.length, 2);
});

test("grouping: series are never merged on the text in brackets", () => {
  const groups = group([
    "House.Of.The.Dragon.S03E03.MULTI.VFF.1080p.WEB.H264-SUPPLY (Game of Thrones)",
    "Game.Of.Thrones.S03.MULTI.1080p.BluRay.x264-NOTAG",
  ]);
  assert.equal(groups.length, 2);
});
