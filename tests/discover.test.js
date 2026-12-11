"use strict";
// Run with: npm test   (node --test, no dependency, no network)
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../extension/src/discover-core.js");
const { parseRelease, normalizeTitle } = require("../extension/src/parser.js");

const NOW = 2026;
const q = (text) => D.parseQuery(text, NOW);

test("palme d'or", () => {
  const i = q("Palme d'or");
  assert.deepEqual(i.awards, ["palme"]);
  assert.equal(i.similarTo, null);
});

test("comme <film> + pays + primé", () => {
  const i = q("un film coréen primé comme Parasite");
  assert.equal(i.similarTo, "Parasite");
  assert.deepEqual(i.countries, ["coree"]);
  assert.ok(i.awards.includes("palme") && i.awards.includes("oscar"));
});

test("similar title keeps its case and stops at the next clause", () => {
  assert.equal(q("dans le style de Le Fabuleux Destin d'Amélie Poulain, mais récent").similarTo, "Le Fabuleux Destin d'Amélie Poulain");
  assert.equal(q("quelque chose comme « La Haine » en noir et blanc").similarTo, "La Haine");
  assert.equal(q("Parasite").similarTo, "Parasite");
});

test("histoire vraie + oscars + décennie", () => {
  const i = q("histoire vraie oscarisée des années 2000");
  assert.equal(i.trueStory, true);
  assert.deepEqual(i.awards, ["oscars"]);
  assert.equal(i.yearFrom, 2000);
  assert.equal(i.yearTo, 2009);
  assert.deepEqual(i.genres, []);
  assert.equal(q("inspiré de faits réels").trueStory, true);
  assert.equal(q("inspiré de faits réels").similarTo, null);
  assert.equal(q("un biopic").trueStory, true);
});

test("oscar du film étranger", () => {
  assert.deepEqual(q("oscar du meilleur film étranger").awards, ["oscar_intl"]);
  assert.deepEqual(q("oscar du meilleur film").awards, ["oscar"]);
});

test("auteur, récent, décennies", () => {
  const i = q("film d'auteur récent");
  assert.equal(i.auteur, true);
  assert.equal(i.yearFrom, NOW - 5);
  assert.equal(q("années 90").yearFrom, 1990);
  assert.equal(q("années 90").yearTo, 1999);
  assert.deepEqual([q("entre 1995 et 2005").yearFrom, q("entre 1995 et 2005").yearTo], [1995, 2005]);
  assert.deepEqual([q("palme d'or 2019").yearFrom, q("palme d'or 2019").yearTo], [2018, 2019]);
});

test("director", () => {
  const i = q("films de Bong Joon-ho");
  assert.equal(i.director, "Bong Joon-ho");
  assert.deepEqual(i.countries, []);
  assert.equal(q("réalisé par Céline Sciamma").director, "Céline Sciamma");
  // "film de guerre" is a genre, not a director
  assert.equal(q("film de guerre").director, null);
  assert.deepEqual(q("film de guerre").genres, ["guerre"]);
});

test("genres and countries", () => {
  const i = q("polar scandinave");
  assert.deepEqual(i.genres, ["policier"]);
  assert.deepEqual(i.countries, ["danemark", "suede", "norvege"]);
  assert.deepEqual(q("comédie française").countries, ["france"]);
});

test("mergeIntents keeps valid model answers and adds keywords", () => {
  const kw = q("histoire vraie des années 90");
  const ai = { awards: ["oscar", "nope"], countries: ["xx"], genres: ["drame"], trueStory: false, auteur: false, nominated: false, similarTo: null, director: null, yearFrom: 1985, yearTo: null };
  const m = D.mergeIntents(ai, kw);
  assert.deepEqual(m.awards, ["oscar"]);
  assert.deepEqual(m.countries, []);
  assert.deepEqual(m.genres, ["drame"]);
  assert.equal(m.trueStory, true); // from keywords
  assert.equal(m.yearFrom, 1990); // keywords win for years
  assert.equal(m.yearTo, 1999);
  assert.equal(D.mergeIntents(null, kw).trueStory, true);
});

test("queries are built for every kind of intent", () => {
  for (const text of ["palme d'or", "histoire vraie", "film d'auteur", "comédie française des années 90", "polar coréen récent"]) {
    const sparql = D.listQuery(q(text));
    assert.match(sparql, /^SELECT \?f/);
    assert.match(sparql, /wikibase:sitelinks/);
  }
  assert.match(D.lookupQuery('Le "film"', "film"), /haswbstatement:P31=Q11424/);
  const seed = { id: "Q61448040", genres: ["Q130232", "Q2484376"], countries: ["Q884"], directors: ["Q495980"], awards: ["Q179808"], year: 2019 };
  assert.equal(D.similarQueries(seed, D.emptyIntent()).length, 3);
});

test("parseFilms / rankFilms / reasonOf", () => {
  const binding = (id, fr, year, sl, awards = "") => ({
    f: { value: "http://www.wikidata.org/entity/" + id },
    fr: { value: fr },
    year: { value: String(year) },
    sl: { value: String(sl) },
    awards: { value: awards },
    genres: { value: "" },
    countries: { value: "" },
    directors: { value: "" },
    directorNames: { value: "" },
    nominations: { value: "" },
  });
  const films = D.parseFilms([binding("Q1", "Vieux", 1990, 80, "http://www.wikidata.org/entity/Q179808@1990"), binding("Q2", "Récent", 2023, 40, "http://www.wikidata.org/entity/Q179808@2023")]);
  const i = q("palme d'or");
  const ranked = D.rankFilms(films, i, null);
  assert.deepEqual(ranked.map((f) => f.title), ["Récent", "Vieux"]);
  assert.equal(D.reasonOf(ranked[0], i, null), "🏆 Palme d'or 2023");
});

test("matching site releases with a Wikidata film", () => {
  const film = { titles: ["Parasite", "기생충"], year: 2019 };
  const ok = (name) => D.releaseMatchesFilm(parseRelease(name), film, normalizeTitle);
  assert.equal(ok("Parasite.2019.MULTi.1080p.BluRay.x264-AMB3R"), true);
  assert.equal(ok("Parasite 2020 FRENCH HDRiP"), true); // ±1 year
  assert.equal(ok("Parasite 1982 FRENCH DVDRIP"), false);
  assert.equal(ok("Parasites.2019.FRENCH.WEB"), false);
  assert.equal(ok("Parasite S01E02 FRENCH HDTV"), false);
  const amelie = { titles: ["Le Fabuleux Destin d'Amélie Poulain", "Amélie"], year: 2001 };
  assert.equal(D.releaseMatchesFilm(parseRelease("Le Fabuleux Destin D Amelie Poulain 2001 FRENCH 1080p"), amelie, normalizeTitle), true);
  assert.deepEqual(D.searchTerms({ titles: ["Green Book : Sur les routes du Sud", "Green Book"] }), ["Green Book"]);
  assert.deepEqual(D.searchTerms({ titles: ["Parasite", "기생충"], year: 2019 }), ["Parasite 2019", "Parasite"]);
  assert.deepEqual(D.searchTerms({ titles: ["Anatomie d'une chute", "Anatomy of a Fall"], year: 2023 }), ["Anatomie d'une chute 2023", "Anatomy of a Fall 2023", "Anatomie d'une chute"]);
});
