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

test("searches are built for every kind of intent", () => {
  const palme = D.listSearch(q("palme d'or"), [], { now: NOW });
  assert.match(palme, /haswbstatement:P166=Q179808/);
  assert.match(palme, /haswbstatement:P31=Q11424\|/);
  const decade = D.listSearch(q("comédie française des années 90"), [], { now: NOW });
  assert.match(decade, /P495=Q142/);
  assert.match(decade, /\(1990 OR 1991 .* OR 1999\)/);
  assert.doesNotMatch(D.listSearch(q("comédie française des années 90"), [], { now: NOW, yearWords: false }), /1990/);
  assert.match(D.listSearch(q("récent"), [], { now: NOW }), /\(2021 OR .* OR 2027\)/);
  assert.match(D.listSearch(q("films"), ["Q495980"], { now: NOW }), /P57=Q495980/);
  const seed = { id: "Q61448040", genres: ["Q130232", "Q2484376"], countries: ["Q884"], directors: ["Q495980"], awards: ["Q179808"], year: 2019 };
  const sims = D.similarSearches(seed, D.emptyIntent());
  assert.equal(sims.length, 3);
  assert.match(sims[1], /P136=Q2484376 haswbstatement:P495=Q884/);
});

test("filmFromEntity / rankFilms / reasonOf", () => {
  const item = (id, fr, date, awardYear, links) => ({
    id,
    labels: { fr: { value: fr }, en: { value: fr + " (en)" } },
    sitelinks: Object.fromEntries(Array.from({ length: links }, (_, k) => ["w" + k, { title: fr }]).concat([["frwiki", { title: fr + " (film)" }]])),
    claims: {
      P577: [{ rank: "normal", mainsnak: { datavalue: { value: { time: "+" + date + "-05-01T00:00:00Z" } } } }, { rank: "normal", mainsnak: { datavalue: { value: { time: "+" + (date + 2) + "-01-01T00:00:00Z" } } } }],
      P166: [{ rank: "normal", mainsnak: { datavalue: { value: { id: "Q179808" } } }, qualifiers: { P585: [{ datavalue: { value: { time: "+" + awardYear + "-01-01T00:00:00Z" } } }] } }],
      P136: [{ rank: "deprecated", mainsnak: { datavalue: { value: { id: "Q645928" } } } }],
    },
  });
  const films = [item("Q1", "Vieux", 1990, 1990, 80), item("Q2", "Récent", 2023, 2023, 40)].map(D.filmFromEntity);
  assert.equal(films[0].year, 1990);
  assert.equal(films[0].original, "Vieux (en)");
  assert.deepEqual(films[0].genres, []); // deprecated statement ignored
  assert.equal(films[0].wikipedia, "https://fr.wikipedia.org/wiki/Vieux_(film)");
  assert.equal(films[0].popularity, 81);
  const i = q("palme d'or");
  const ranked = D.rankFilms(films, i, null);
  assert.deepEqual(ranked.map((f) => f.title), ["Récent", "Vieux"]);
  assert.equal(D.reasonOf(ranked[0], i, null), "🏆 Palme d'or 2023");
});

test("discover: list, year filter and paging", async () => {
  const mk = (id, year) => ({ id, labels: { fr: { value: "Film " + id } }, sitelinks: {}, claims: { P577: [{ rank: "normal", mainsnak: { datavalue: { value: { time: `+${year}-01-01T00:00:00Z` } } } }] } });
  const years = { Q1: 1995, Q2: 2005, Q3: 1999, Q4: 1991 };
  const calls = [];
  const call = async (p) => {
    calls.push(p);
    if (p.list === "search") return { query: { search: Object.keys(years).map((title) => ({ title })) } };
    return { entities: Object.fromEntries(p.ids.split("|").map((id) => [id, mk(id, years[id] || 2000)])) };
  };
  const s = await D.discover(q("comédie des années 90"), call);
  assert.equal(s.error, undefined);
  const films = await s.next(10);
  assert.deepEqual(films.map((f) => f.id), ["Q1", "Q3", "Q4"]);
  assert.equal(s.done, true);
  assert.ok(calls.some((p) => p.list === "search" && /1990 OR/.test(p.srsearch)));
  // few hits with the years as words: a second search without them
  assert.ok(calls.some((p) => p.list === "search" && !/1990/.test(p.srsearch)));
  const bad = await D.discover(D.emptyIntent(), call);
  assert.match(bad.error, /pas compris/);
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

test("mergeIntents drops genres the sentence doesn't name", () => {
  const text = "un drame social un peu lent qui a gagné à Cannes";
  const kw = D.parseQuery(text, 2026);
  const m = D.mergeIntents({ awards: ["cannes"], genres: ["drame", "proces"], countries: ["france"] }, kw, text);
  assert.deepEqual(m.genres, ["drame"]);
  assert.deepEqual(m.countries, []);
  const kr = "un polar coréen";
  assert.deepEqual(D.mergeIntents({ countries: ["coree"] }, D.parseQuery(kr, 2026), kr).countries, ["coree"]);
  const scary = "un film qui fait flipper avec des zombies";
  assert.deepEqual(D.mergeIntents({ genres: ["horreur", "comedie"] }, D.parseQuery(scary, 2026), scary).genres, ["horreur"]);
});

test("mergeIntents doesn't take the whole sentence for a title when the model understood it", () => {
  const text = "un film qui fait flipper avec des zombies";
  const kw = D.parseQuery(text, 2026);
  assert.ok(kw.similarTo);
  const m = D.mergeIntents({ genres: ["horreur"] }, kw, text);
  assert.equal(m.similarTo, null);
  assert.deepEqual(m.genres, ["horreur"]);
  assert.equal(D.mergeIntents({}, D.parseQuery("Parasite", 2026), "Parasite").similarTo, "Parasite");
});
