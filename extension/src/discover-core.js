/*
 * "Découvrir" : logique pure (sans DOM), partagée par le script de contenu,
 * le script d'arrière-plan et les tests Node.
 *
 * 1. Une phrase ("film coréen primé comme Parasite", "histoire vraie oscarisée
 *    années 2000"…) devient une intention structurée : par mots-clés, ou par
 *    l'IA locale de Chrome (Gemini Nano) quand elle est disponible.
 * 2. L'intention devient des requêtes SPARQL pour Wikidata (gratuit, sans clé).
 * 3. Les films trouvés sont classés, puis rapprochés des torrents du site.
 */
(function (root) {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Vocabulary (Wikidata ids)                                            */
  /* ------------------------------------------------------------------ */
  const AWARDS = {
    palme: { ids: ["Q179808"], label: "Palme d'or" },
    cannes: { ids: ["Q179808", "Q844804"], label: "Cannes (Palme d'or, Grand prix)" },
    oscar: { ids: ["Q102427"], label: "Oscar du meilleur film" },
    oscar_intl: { ids: ["Q105304"], label: "Oscar du meilleur film international" },
    oscars: { ids: ["Q102427", "Q105304", "Q103360", "Q103916", "Q103618", "Q41417", "Q107258"], label: "Oscars" },
    lion: { ids: ["Q209459"], label: "Lion d'or (Venise)" },
    ours: { ids: ["Q154590"], label: "Ours d'or (Berlin)" },
    cesar: { ids: ["Q645595"], label: "César du meilleur film" },
    golden_globe: { ids: ["Q1011509", "Q387380"], label: "Golden Globe" },
    bafta: { ids: ["Q139184"], label: "BAFTA du meilleur film" },
  };
  // "primé", "récompensé" without naming a prize.
  const MAJOR_AWARDS = ["palme", "oscar", "oscar_intl", "lion", "ours", "cesar", "golden_globe", "bafta", "cannes"];

  // Prize id -> short label shown on the cards.
  const AWARD_LABELS = {
    Q179808: "Palme d'or",
    Q844804: "Grand prix de Cannes",
    Q102427: "Oscar du meilleur film",
    Q105304: "Oscar du film international",
    Q103360: "Oscar de la réalisation",
    Q103916: "Oscar du meilleur acteur",
    Q103618: "Oscar de la meilleure actrice",
    Q41417: "Oscar du scénario original",
    Q107258: "Oscar du scénario adapté",
    Q209459: "Lion d'or",
    Q154590: "Ours d'or",
    Q645595: "César du meilleur film",
    Q1011509: "Golden Globe du film dramatique",
    Q387380: "Golden Globe du film étranger",
    Q139184: "BAFTA du meilleur film",
  };
  const ALL_AWARD_IDS = Object.keys(AWARD_LABELS);
  // Competition of the big three festivals: our definition of "film d'auteur".
  const FESTIVAL_IDS = ["Q179808", "Q209459", "Q154590"];

  // "Based on a true story": biographical film, film based on actual events, docudrama.
  const TRUE_STORY_GENRES = ["Q645928", "Q28146524", "Q622370"];

  const GENRES = {
    drame: { ids: ["Q130232"], label: "Drame", re: /\bdrames?\b|dramatiques?/ },
    comedie: { ids: ["Q157443"], label: "Comédie", re: /comedies?\b|\bdroles?\b|humour/ },
    thriller: { ids: ["Q2484376"], label: "Thriller", re: /thrillers?|suspense/ },
    policier: { ids: ["Q959790", "Q2421031"], label: "Policier", re: /policiers?|polars?|\bcrimes?\b|criminels?|gangsters?|mafia/ },
    guerre: { ids: ["Q369747"], label: "Guerre", re: /\bguerres?\b/ },
    horreur: { ids: ["Q200092"], label: "Horreur", re: /horreur|epouvante|\bpeur\b/ },
    sf: { ids: ["Q471839"], label: "Science-fiction", re: /science.?fiction|\bsf\b|anticipation/ },
    fantastique: { ids: ["Q2973181"], label: "Fantastique", re: /fantastiques?|fantasy/ },
    animation: { ids: ["Q202866"], label: "Animation", re: /animation|\banimes?\b|dessins? animes?/ },
    romance: { ids: ["Q1054574"], label: "Romance", re: /romance|romantiques?|histoires? d.amour/ },
    documentaire: { ids: ["Q93204"], label: "Documentaire", re: /documentaires?|\bdocus?\b/ },
    historique: { ids: ["Q17013749", "Q116514801"], label: "Historique", re: /historiques?|\bd.epoque\b/ },
    western: { ids: ["Q172980"], label: "Western", re: /westerns?/ },
    action: { ids: ["Q188473"], label: "Action", re: /\baction\b/ },
    musical: { ids: ["Q842256"], label: "Musical", re: /musical|comedies? musicales?/ },
    proces: { ids: ["Q3072039"], label: "Procès", re: /\bproces\b|judiciaires?/ },
  };
  // Too common to say much about how close two films are.
  const GENERIC_GENRES = new Set(["Q130232", "Q157443", "Q188473"]);

  const COUNTRIES = {
    france: { id: "Q142", label: "France", re: /\bfran(ce|cais|caise|caises)\b/ },
    usa: { id: "Q30", label: "États-Unis", re: /americain|americaine|etats.unis|\busa\b|hollywood/ },
    coree: { id: "Q884", label: "Corée du Sud", re: /coree|coreen|coreenne/ },
    japon: { id: "Q17", label: "Japon", re: /japon|japonais/ },
    italie: { id: "Q38", label: "Italie", re: /itali/ },
    espagne: { id: "Q29", label: "Espagne", re: /espagn/ },
    royaume_uni: { id: "Q145", label: "Royaume-Uni", re: /britanni|royaume.uni|angleterre|\banglais(e|es)?\b/ },
    allemagne: { id: "Q183", label: "Allemagne", re: /allemagne|allemand/ },
    iran: { id: "Q794", label: "Iran", re: /\biran/ },
    inde: { id: "Q668", label: "Inde", re: /\binde\b|\bindiens?\b|\bindiennes?\b|bollywood/ },
    chine: { id: "Q148", label: "Chine", re: /\bchin(e|ois|oise)\b/ },
    hong_kong: { id: "Q8646", label: "Hong Kong", re: /hong.?kong/ },
    taiwan: { id: "Q865", label: "Taïwan", re: /taiwan/ },
    danemark: { id: "Q35", label: "Danemark", re: /danemark|danois/ },
    suede: { id: "Q34", label: "Suède", re: /suede|suedois/ },
    norvege: { id: "Q20", label: "Norvège", re: /norv[eè]g/ },
    belgique: { id: "Q31", label: "Belgique", re: /belgique|\bbelges?\b/ },
    mexique: { id: "Q96", label: "Mexique", re: /mexi/ },
    bresil: { id: "Q155", label: "Brésil", re: /bresil/ },
    argentine: { id: "Q414", label: "Argentine", re: /argentin/ },
    canada: { id: "Q16", label: "Canada", re: /canad|quebec/ },
    turquie: { id: "Q43", label: "Turquie", re: /turquie|\bturcs?\b|\bturques?\b/ },
    pologne: { id: "Q36", label: "Pologne", re: /polog|polonais/ },
    russie: { id: "Q159", label: "Russie", re: /russ(e|es|ie)\b/ },
    roumanie: { id: "Q218", label: "Roumanie", re: /roumain|roumanie/ },
    australie: { id: "Q408", label: "Australie", re: /australi/ },
    irlande: { id: "Q27", label: "Irlande", re: /irland/ },
    grece: { id: "Q41", label: "Grèce", re: /grece|\bgrecs?\b|\bgrecques?\b/ },
    liban: { id: "Q822", label: "Liban", re: /liban/ },
    israel: { id: "Q801", label: "Israël", re: /israel/ },
  };

  /* ------------------------------------------------------------------ */
  /* Intent                                                               */
  /* ------------------------------------------------------------------ */
  function emptyIntent() {
    return { awards: [], nominated: false, trueStory: false, auteur: false, similarTo: null, director: null, countries: [], genres: [], yearFrom: null, yearTo: null };
  }

  /** Lower case, no accents, single spaces. */
  function fold(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[’`]/g, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  const SIMILAR_RE =
    /(?:\bcomme\b|\bgenre\b|\bsimilaires? (?:a|au|aux)\b|\bdans (?:le|la) (?:style|veine|lignee|genre) (?:de|du|d')|\bqui ressemblen?t? (?:a|au)\b|\bdu meme (?:genre|style) que\b|\bproches? de\b|\bfacon\b|\binspires? (?:de|par)\b(?! (?:faits|fait|une|d'une|histoires?)\b))\s*(.+)$/i;
  const DIRECTOR_RE = /(?:realises? par|realisee?s? par|\bfilms? (?:de|du realisateur|de la realisatrice)|\bdu realisateur|\bde la realisatrice|\bcineaste)\s+(.+)$/i;
  // Words that end a title / name captured at the end of the sentence.
  const TAIL_STOP = /\s+(?:mais|avec|sans|en|des|dans|sorti|sortis|pendant|depuis|avant|apres|entre|annees|qui|recompense|recompenses|prime|primes|histoire|oscarise|oscarises)\b.*$|[,;.!?].*$/i;

  /** Original-case slice of `text` matching folded offsets (fold keeps lengths for Latin text). */
  function originalSlice(text, folded, start, end) {
    const t = String(text).replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
    return t.length === folded.length ? t.slice(start, end) : folded.slice(start, end);
  }

  function cleanCapture(s) {
    return s
      .replace(/^["«“'\s]+|["»”'\s]+$/g, "")
      .replace(/^(?:le film|la serie|le|la|les|l')\s+(?=\p{Lu})/u, "")
      .trim();
  }

  /** Keyword parser: always available (Firefox, Chrome without Gemini Nano). */
  function parseQuery(text, now = new Date().getFullYear()) {
    const intent = emptyIntent();
    const f = fold(text);
    if (!f) return intent;
    const add = (arr, v) => {
      if (!arr.includes(v)) arr.push(v);
    };

    // "comme Parasite", "films de Bong Joon-ho": captured first, removed from the rest
    // so that "Parasite" or a director's name is not read as a country / genre.
    let rest = f;
    const sim = f.match(SIMILAR_RE);
    if (sim) {
      const start = sim.index + sim[0].length - sim[1].length;
      const raw = originalSlice(text, f, start, f.length).replace(TAIL_STOP, "");
      const title = cleanCapture(raw);
      if (title.length >= 2) {
        intent.similarTo = title;
        rest = f.slice(0, sim.index) + " " + f.slice(start + fold(raw).length);
      }
    }
    if (!intent.similarTo) {
      const dir = rest.match(DIRECTOR_RE);
      if (dir) {
        const start = dir.index + dir[0].length - dir[1].length;
        const raw = originalSlice(text, f, start, f.length).replace(TAIL_STOP, "");
        const name = cleanCapture(raw);
        // A name: at least two words, or one word starting with a capital in the original text.
        if (name.length >= 3 && (/\s/.test(name) || /^\p{Lu}/u.test(name)) && !/^(?:guerre|science|horreur|action|cannes|venise|berlin)/i.test(fold(name))) {
          intent.director = name;
          rest = rest.slice(0, dir.index) + " " + rest.slice(start + fold(raw).length);
        }
      }
    }

    // Prizes
    if (/palme/.test(rest)) add(intent.awards, "palme");
    else if (/cannes|croisette/.test(rest)) add(intent.awards, "cannes");
    if (/oscar/.test(rest)) {
      if (/etranger|international|langue etrangere/.test(rest)) add(intent.awards, "oscar_intl");
      else if (/meilleur film/.test(rest)) add(intent.awards, "oscar");
      else add(intent.awards, "oscars");
    }
    if (/lion d'?or|venise|mostra/.test(rest)) add(intent.awards, "lion");
    if (/ours d'?or|berlin/.test(rest)) add(intent.awards, "ours");
    if (/\bcesars?\b/.test(rest)) add(intent.awards, "cesar");
    if (/golden ?globes?/.test(rest)) add(intent.awards, "golden_globe");
    if (/\bbaftas?\b/.test(rest)) add(intent.awards, "bafta");
    if (!intent.awards.length && /\bprimes?\b|primee?s?\b|recompens|\bprix\b|laureat|couronne|awards?\b|chefs?.d.oeuvre|culte|classiques?/.test(rest)) {
      intent.awards.push(...MAJOR_AWARDS);
    }
    if (/nomme|nomine|selectionne|selection|en competition|\bcompetition\b/.test(rest)) intent.nominated = true;

    // True story
    if (/histoires? vraies?|vraies? histoires?|faits? reels?|faits? divers|evenements? reels?|inspire d'une histoire|tire d'une histoire|biopic|biograph|true story|real(?:-| )life|a vu le jour|personnage reel|vraie vie/.test(rest)) {
      intent.trueStory = true;
    }
    // Auteur
    if (/\bauteurs?\b|art et essai|art.?house|cinephile|independant|exigeant|contemplatif|festivals?/.test(rest)) intent.auteur = true;

    for (const [key, c] of Object.entries(COUNTRIES)) if (c.re.test(rest)) add(intent.countries, key);
    if (/scandinave|nordique/.test(rest)) for (const k of ["danemark", "suede", "norvege"]) add(intent.countries, k);
    if (/asiatique/.test(rest)) for (const k of ["coree", "japon", "chine", "hong_kong", "taiwan"]) add(intent.countries, k);
    for (const [key, g] of Object.entries(GENRES)) if (g.re.test(rest)) add(intent.genres, key);
    // "historique" is implied by "histoire vraie": don't add it from that phrase alone.
    if (intent.trueStory && !/historiques?|\bd.epoque\b/.test(rest)) intent.genres = intent.genres.filter((g) => g !== "historique");

    // Years
    const yr = (y) => {
      y = parseInt(y, 10);
      if (y < 100) y += y < 30 ? 2000 : 1900;
      return y;
    };
    let m;
    if ((m = rest.match(/entre (\d{4}) et (\d{4})/))) {
      intent.yearFrom = Math.min(yr(m[1]), yr(m[2]));
      intent.yearTo = Math.max(yr(m[1]), yr(m[2]));
    } else if ((m = rest.match(/annees? ?(\d{2,4})\b/))) {
      const d = yr(m[1]);
      intent.yearFrom = d - (d % 10);
      intent.yearTo = intent.yearFrom + 9;
    } else if ((m = rest.match(/\b(19[2-9]\d|20[0-4]\d)s\b/))) {
      intent.yearFrom = +m[1];
      intent.yearTo = +m[1] + 9;
    } else {
      if ((m = rest.match(/(?:depuis|apres|a partir de|post) ?(\d{4})/))) intent.yearFrom = +m[1];
      if ((m = rest.match(/(?:avant|jusqu'en|jusqu'a) ?(\d{4})/))) intent.yearTo = +m[1];
      if (intent.yearFrom === null && intent.yearTo === null && (m = rest.match(/\b(19[2-9]\d|20[0-4]\d)\b/))) {
        // "palme d'or 2019": the film is from that year or the year before.
        intent.yearFrom = +m[1] - (intent.awards.length ? 1 : 0);
        intent.yearTo = +m[1];
      }
    }
    if (intent.yearFrom === null && intent.yearTo === null) {
      if (/\brecents?\b|\brecentes?\b|derniers?|dernieres?|nouveaux?|nouvelles?/.test(rest)) intent.yearFrom = now - 5;
      else if (/\bvieux\b|anciens?|classiques?|noir et blanc/.test(rest)) intent.yearTo = 1980;
    }

    // Nothing understood: the whole text is probably a film title ("Parasite").
    if (!hasCriteria(intent) && f.length >= 2) intent.similarTo = cleanCapture(originalSlice(text, f, 0, f.length));
    return intent;
  }

  function hasCriteria(i) {
    return !!(i.awards.length || i.trueStory || i.auteur || i.similarTo || i.director || i.countries.length || i.genres.length || i.yearFrom || i.yearTo);
  }

  /** Validates an intent coming from the language model, then completes it with the keyword parser. */
  function mergeIntents(ai, kw) {
    const out = emptyIntent();
    const pick = (arr, dict) => (Array.isArray(arr) ? [...new Set(arr.filter((x) => typeof x === "string" && x in dict))] : []);
    if (ai && typeof ai === "object") {
      out.awards = pick(ai.awards, AWARDS);
      out.countries = pick(ai.countries, COUNTRIES);
      out.genres = pick(ai.genres, GENRES);
      out.nominated = ai.nominated === true;
      out.trueStory = ai.trueStory === true;
      out.auteur = ai.auteur === true;
      const str = (s) => (typeof s === "string" && s.trim().length >= 2 && s.trim().length < 80 ? s.trim() : null);
      out.similarTo = str(ai.similarTo);
      out.director = str(ai.director);
      const year = (y) => (Number.isInteger(y) && y >= 1890 && y <= 2100 ? y : null);
      out.yearFrom = year(ai.yearFrom);
      out.yearTo = year(ai.yearTo);
    }
    // Keywords are exact matches: they complete (never contradict) the model's answer.
    for (const k of ["awards", "countries", "genres"]) for (const v of kw[k]) if (!out[k].includes(v)) out[k].push(v);
    for (const k of ["nominated", "trueStory", "auteur"]) out[k] = out[k] || kw[k];
    if (kw.yearFrom !== null || kw.yearTo !== null) {
      out.yearFrom = kw.yearFrom;
      out.yearTo = kw.yearTo;
    }
    if (!out.similarTo && !out.director) {
      out.similarTo = kw.similarTo;
      out.director = kw.director;
    }
    if (out.similarTo && out.director) out.director = null;
    if (out.awards.includes("palme")) out.awards = out.awards.filter((a) => a !== "cannes");
    if (out.awards.includes("oscars")) out.awards = out.awards.filter((a) => a !== "oscar");
    return out;
  }

  /** JSON schema given to Gemini Nano (responseConstraint). */
  const INTENT_SCHEMA = {
    type: "object",
    properties: {
      awards: { type: "array", items: { type: "string", enum: Object.keys(AWARDS) } },
      nominated: { type: "boolean" },
      trueStory: { type: "boolean" },
      auteur: { type: "boolean" },
      similarTo: { type: ["string", "null"] },
      director: { type: ["string", "null"] },
      countries: { type: "array", items: { type: "string", enum: Object.keys(COUNTRIES) } },
      genres: { type: "array", items: { type: "string", enum: Object.keys(GENRES) } },
      yearFrom: { type: ["integer", "null"] },
      yearTo: { type: ["integer", "null"] },
    },
    required: ["awards", "nominated", "trueStory", "auteur", "similarTo", "director", "countries", "genres", "yearFrom", "yearTo"],
    additionalProperties: false,
  };

  function aiSystemPrompt(now = new Date().getFullYear()) {
    return [
      "Tu transformes une demande de recherche de films (en français) en critères JSON. Nous sommes en " + now + ".",
      "awards : prix remportés. Valeurs : " + Object.entries(AWARDS).map(([k, a]) => `${k} = ${a.label}`).join(" ; ") + ". « primé » ou « récompensé » sans prix précis = palme, oscar, oscar_intl, lion, ours, cesar.",
      "nominated : true si la personne accepte les films seulement nommés ou en compétition.",
      "trueStory : true pour une histoire vraie, des faits réels, un biopic.",
      "auteur : true pour un film d'auteur, art et essai, cinéma exigeant ou de festival.",
      "similarTo : titre exact d'un film cité comme exemple (« comme Parasite » → \"Parasite\"), sinon null.",
      "director : nom d'un réalisateur cité, sinon null.",
      "countries : pays de production. Valeurs : " + Object.keys(COUNTRIES).join(", ") + ".",
      "genres : " + Object.keys(GENRES).join(", ") + ". N'en mets que si la demande en parle.",
      "yearFrom / yearTo : années de sortie (« années 90 » → 1990 et 1999, « récent » → " + (now - 5) + " et null), sinon null.",
      "Ne devine rien qui ne soit pas dans la demande.",
    ].join("\n");
  }

  /** Short human readable description of an intent (chips above the results). */
  function describeIntent(i) {
    const out = [];
    if (i.similarTo) out.push("🔁 Comme « " + i.similarTo + " »");
    if (i.director) out.push("🎬 Réalisé par " + i.director);
    if (i.awards.length) {
      const same = i.awards.length >= MAJOR_AWARDS.length - 1 && MAJOR_AWARDS.every((a) => i.awards.includes(a) || a === "cannes");
      out.push("🏆 " + (same ? "Grands prix" : i.awards.map((a) => AWARDS[a].label).join(", ")) + (i.nominated ? " (ou nommé)" : ""));
    }
    if (i.trueStory) out.push("📖 Histoire vraie");
    if (i.auteur) out.push("🎭 Cinéma d'auteur");
    if (i.countries.length) out.push("🌍 " + i.countries.map((c) => COUNTRIES[c].label).join(", "));
    if (i.genres.length) out.push("🎞️ " + i.genres.map((g) => GENRES[g].label).join(", "));
    if (i.yearFrom || i.yearTo) {
      if (i.yearFrom && i.yearTo) out.push("📅 " + (i.yearFrom === i.yearTo ? i.yearFrom : i.yearFrom + "–" + i.yearTo));
      else if (i.yearFrom) out.push("📅 Depuis " + i.yearFrom);
      else out.push("📅 Avant " + i.yearTo);
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* SPARQL                                                               */
  /* ------------------------------------------------------------------ */
  const FILM_TYPES = "wd:Q11424 wd:Q202866 wd:Q93204 wd:Q24869";
  const qid = (s) => String(s).replace(/^.*\//, "");
  const vals = (ids) => ids.map((x) => "wd:" + x).join(" ");
  const sparqlString = (s) => JSON.stringify(String(s).slice(0, 120));

  function yearFilter(i, v = "?f") {
    if (!i.yearFrom && !i.yearTo) return "";
    const c = [];
    if (i.yearFrom) c.push(`?yr >= ${i.yearFrom | 0}`);
    if (i.yearTo) c.push(`?yr <= ${i.yearTo | 0}`);
    return `${v} wdt:P577 ?date. BIND(YEAR(?date) AS ?yr) FILTER(${c.join(" && ")})`;
  }

  function awardIds(i) {
    return [...new Set(i.awards.flatMap((a) => (AWARDS[a] ? AWARDS[a].ids : [])))];
  }

  /**
   * Films matching a list-like intent (prizes, true story, auteur, country, genre, years, director id).
   * Returns ?f and ?sl (number of Wikipedia articles = popularity).
   */
  function listQuery(i, { directorIds = [], limit = 200 } = {}) {
    const parts = [];
    const ids = awardIds(i);
    if (ids.length) {
      const won = `{ ?f wdt:P166 ?aw. VALUES ?aw { ${vals(ids)} } }`;
      parts.push(i.nominated ? `{ ${won} UNION { ?f wdt:P1411 ?nm. VALUES ?nm { ${vals(ids)} } } }` : won);
    }
    if (directorIds.length) parts.push(`?f wdt:P57 ?dir. VALUES ?dir { ${vals(directorIds)} }`);
    if (i.trueStory) {
      parts.push(
        `{ { ?f wdt:P136 ?tg. VALUES ?tg { ${vals(TRUE_STORY_GENRES)} } } }`
      );
    }
    if (i.auteur) {
      parts.push(`{ { ?f wdt:P1411 ?fest. VALUES ?fest { ${vals(FESTIVAL_IDS)} } } UNION { ?f wdt:P166 ?fest2. VALUES ?fest2 { ${vals(FESTIVAL_IDS)} } } UNION { ?f wdt:P136 wd:Q1135802. } }`);
    }
    if (i.countries.length) parts.push(`?f wdt:P495 ?ctry. VALUES ?ctry { ${vals(i.countries.map((c) => COUNTRIES[c].id))} }`);
    if (i.genres.length) parts.push(`?f wdt:P136 ?gen. VALUES ?gen { ${vals(i.genres.flatMap((g) => GENRES[g].ids))} }`);
    const yf = yearFilter(i);
    if (yf) parts.push(yf);
    return `SELECT ?f (MAX(?sl0) AS ?sl) WHERE {
  ${parts.join("\n  ")}
  ?f wdt:P31 ?type. VALUES ?type { ${FILM_TYPES} }
  ?f wikibase:sitelinks ?sl0.
} GROUP BY ?f ORDER BY DESC(?sl) LIMIT ${limit | 0}`;
  }

  /** Finds a film (or a director) by its name, in any language (Wikidata full-text search). */
  function lookupQuery(name, kind) {
    const filter = kind === "person" ? "haswbstatement:P106=Q2526255|P106=Q3455803" : "haswbstatement:P31=Q11424|P31=Q202866|P31=Q93204|P31=Q24869";
    const term = String(name).replace(/[’‘`´]/g, "'").replace(/["\\«»“”]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
    return `SELECT ?item ?sl (SAMPLE(?fr0) AS ?fr) (SAMPLE(?en0) AS ?en) WHERE {
  SERVICE wikibase:mwapi {
    bd:serviceParam wikibase:endpoint "www.wikidata.org"; wikibase:api "Search";
      mwapi:srsearch ${sparqlString(term + " " + filter)}; mwapi:srlimit "15".
    ?item wikibase:apiOutputItem mwapi:title.
  }
  ?item wikibase:sitelinks ?sl.
  OPTIONAL { ?item rdfs:label ?fr0. FILTER(LANG(?fr0) = "fr") }
  OPTIONAL { ?item rdfs:label ?en0. FILTER(LANG(?en0) = "en") }
} GROUP BY ?item ?sl ORDER BY DESC(?sl)`;
  }

  /** Best hit of lookupQuery: an exact title first, then the most famous. */
  function pickLookup(name, bindings) {
    const want = fold(name).replace(/[^\p{L}\p{N} ]/gu, "");
    const norm = (s) => fold(s).replace(/[^\p{L}\p{N} ]/gu, "");
    const exact = bindings.find((b) => [val(b, "fr"), val(b, "en")].some((l) => l && norm(l) === want));
    const hit = exact || bindings[0];
    return hit ? qid(val(hit, "item")) : null;
  }

  /** Genres, countries, directors, prizes and year of one film: the "seed" of a "comme X" search. */
  function seedQuery(id) {
    return `SELECT ?p ?v WHERE {
  VALUES ?p { "genre" "country" "director" "award" "year" }
  { BIND("genre" AS ?p) wd:${id} wdt:P136 ?v. }
  UNION { BIND("country" AS ?p) wd:${id} wdt:P495 ?v. }
  UNION { BIND("director" AS ?p) wd:${id} wdt:P57 ?v. }
  UNION { BIND("award" AS ?p) wd:${id} wdt:P166 ?v. VALUES ?v { ${vals(ALL_AWARD_IDS)} } }
  UNION { BIND("year" AS ?p) wd:${id} wdt:P577 ?d. BIND(YEAR(?d) AS ?v) }
}`;
  }

  /**
   * Candidates close to a seed film, one small query per kind of closeness
   * (a single big UNION times out on Wikidata for common genres like "drama").
   */
  function similarQueries(seed, i, limit = 120) {
    const specific = seed.genres.filter((g) => !GENERIC_GENRES.has(g) && !TRUE_STORY_GENRES.includes(g));
    const genres = specific.length ? specific : seed.genres;
    const countries = i.countries.length ? i.countries.map((c) => COUNTRIES[c].id) : seed.countries;
    const yi = i.yearFrom || i.yearTo ? i : seed.year ? { yearFrom: seed.year - 20, yearTo: seed.year + 12 } : {};
    const minLinks = specific.length ? 8 : 20;
    const wrap = (body, links) => `SELECT DISTINCT ?f ?sl WHERE {
  ${body}
  FILTER(?f != wd:${seed.id})
  ?f wdt:P31 ?type. VALUES ?type { ${FILM_TYPES} }
  ?f wikibase:sitelinks ?sl. FILTER(?sl >= ${links})
  ${yearFilter(yi)}
} ORDER BY DESC(?sl) LIMIT ${limit | 0}`;
    const out = [];
    if (seed.directors.length) out.push(`SELECT DISTINCT ?f ?sl WHERE { ?f wdt:P57 ?d. VALUES ?d { ${vals(seed.directors)} } FILTER(?f != wd:${seed.id}) ?f wikibase:sitelinks ?sl. } ORDER BY DESC(?sl) LIMIT 40`);
    if (genres.length && countries.length) out.push(wrap(`?f wdt:P495 ?c. VALUES ?c { ${vals(countries)} } ?f wdt:P136 ?g. VALUES ?g { ${vals(genres)} }`, minLinks));
    if (genres.length) out.push(wrap(`?f wdt:P166 ?a. VALUES ?a { ${vals(ALL_AWARD_IDS)} } ?f wdt:P136 ?g. VALUES ?g { ${vals(genres)} }`, 8));
    return out;
  }

  /** Everything we show about a list of films (one row per film). */
  function detailsQuery(ids) {
    return `SELECT ?f
  (SAMPLE(?fr0) AS ?fr) (SAMPLE(?en0) AS ?en) (SAMPLE(?orig0) AS ?orig) (MIN(?yr0) AS ?year) (SAMPLE(?sl0) AS ?sl) (SAMPLE(?wp0) AS ?wp)
  (GROUP_CONCAT(DISTINCT STR(?g); separator=" ") AS ?genres)
  (GROUP_CONCAT(DISTINCT STR(?c); separator=" ") AS ?countries)
  (GROUP_CONCAT(DISTINCT STR(?d); separator=" ") AS ?directors)
  (GROUP_CONCAT(DISTINCT ?dl; separator="|") AS ?directorNames)
  (GROUP_CONCAT(DISTINCT CONCAT(STR(?a), "@", STR(COALESCE(?ay, ""))); separator=" ") AS ?awards)
  (GROUP_CONCAT(DISTINCT STR(?n); separator=" ") AS ?nominations)
WHERE {
  VALUES ?f { ${vals(ids)} }
  OPTIONAL { ?f rdfs:label ?fr0. FILTER(LANG(?fr0) = "fr") }
  OPTIONAL { ?f rdfs:label ?en0. FILTER(LANG(?en0) = "en") }
  OPTIONAL { ?f wdt:P1476 ?orig0. }
  OPTIONAL { ?f wdt:P577 ?date. BIND(YEAR(?date) AS ?yr0) }
  OPTIONAL { ?f wikibase:sitelinks ?sl0. }
  OPTIONAL { ?wp0 schema:about ?f; schema:isPartOf <https://fr.wikipedia.org/>. }
  OPTIONAL { ?f wdt:P136 ?g. }
  OPTIONAL { ?f wdt:P495 ?c. }
  OPTIONAL { ?f wdt:P57 ?d. OPTIONAL { ?d rdfs:label ?dl. FILTER(LANG(?dl) = "fr") } }
  OPTIONAL { ?f p:P166 ?as. ?as ps:P166 ?a. VALUES ?a { ${vals(ALL_AWARD_IDS)} } OPTIONAL { ?as pq:P585 ?ad. BIND(YEAR(?ad) AS ?ay) } }
  OPTIONAL { ?f wdt:P1411 ?n. VALUES ?n { ${vals(ALL_AWARD_IDS)} } }
} GROUP BY ?f`;
  }

  /* ------------------------------------------------------------------ */
  /* Results                                                              */
  /* ------------------------------------------------------------------ */
  const val = (b, k) => (b[k] ? b[k].value : "");
  // Titles a French site can use: Latin script only (not 기생충 or یک تصادف ساده).
  const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u;
  const words = (s) => (s ? s.split(/\s+/).filter(Boolean).map(qid) : []);

  function parseSeed(id, bindings) {
    const seed = { id, genres: [], countries: [], directors: [], awards: [], year: null };
    for (const b of bindings) {
      const p = val(b, "p");
      const v = val(b, "v");
      if (p === "year") seed.year = seed.year ? Math.min(seed.year, +v) : +v;
      else if (p === "genre") seed.genres.push(qid(v));
      else if (p === "country") seed.countries.push(qid(v));
      else if (p === "director") seed.directors.push(qid(v));
      else if (p === "award") seed.awards.push(qid(v));
    }
    return seed;
  }

  function parseFilms(bindings) {
    return bindings.map((b) => {
      const awards = words(val(b, "awards")).map((s) => {
        const [id, y] = s.split("@");
        return { id, year: y ? +y : null };
      });
      const fr = val(b, "fr");
      const en = val(b, "en");
      const orig = val(b, "orig");
      const id = qid(val(b, "f"));
      return {
        id,
        title: fr || en || orig || id,
        titles: [...new Set([fr, en, orig].filter(Boolean))],
        original: [orig, en].find((t) => t && t !== (fr || en) && LATIN.test(t)) || null,
        year: val(b, "year") ? +val(b, "year") : null,
        popularity: +val(b, "sl") || 0,
        wikipedia: val(b, "wp") || null,
        genres: words(val(b, "genres")),
        countries: words(val(b, "countries")),
        directors: words(val(b, "directors")),
        directorNames: val(b, "directorNames").split("|").filter(Boolean),
        awards,
        nominations: words(val(b, "nominations")),
      };
    });
  }

  /** Why this film is in the list (one short line on its card). */
  function reasonOf(film, i, seed) {
    const parts = [];
    const wanted = new Set(awardIds(i));
    const shown = film.awards.filter((a) => !wanted.size || wanted.has(a.id));
    const best = (shown.length ? shown : film.awards).slice().sort((a, b) => ALL_AWARD_IDS.indexOf(a.id) - ALL_AWARD_IDS.indexOf(b.id))[0];
    if (best) parts.push("🏆 " + AWARD_LABELS[best.id] + (best.year ? " " + best.year : ""));
    else if (i.nominated || i.auteur) {
      const n = film.nominations.find((x) => !wanted.size || wanted.has(x)) || film.nominations.find((x) => FESTIVAL_IDS.includes(x));
      if (n) parts.push("En compétition : " + AWARD_LABELS[n].replace(/^Oscar du |^Oscar de la /, "Oscar "));
    }
    if (seed && film.directors.some((d) => seed.directors.includes(d))) parts.push("même réalisateur");
    if (i.trueStory || film.genres.some((g) => TRUE_STORY_GENRES.includes(g))) {
      if (film.genres.some((g) => TRUE_STORY_GENRES.includes(g)) || i.trueStory) parts.push("📖 histoire vraie");
    }
    if (!parts.length && film.directorNames.length) parts.push("de " + film.directorNames.slice(0, 2).join(", "));
    return parts.slice(0, 2).join(" · ");
  }

  /** Similarity score of a candidate with the seed film. */
  function similarity(film, seed, i) {
    let s = 0;
    const wanted = i ? awardIds(i) : [];
    if (wanted.length && film.awards.some((a) => wanted.includes(a.id))) s += 3;
    if (i && i.trueStory && film.genres.some((g) => TRUE_STORY_GENRES.includes(g))) s += 3;
    for (const d of film.directors) if (seed.directors.includes(d)) s += 6;
    for (const g of film.genres) if (seed.genres.includes(g)) s += GENERIC_GENRES.has(g) ? 0.5 : 1.6;
    for (const c of film.countries) if (seed.countries.includes(c)) s += 2;
    if (film.awards.length && seed.awards.length) s += 1.5;
    for (const a of film.awards) if (seed.awards.includes(a.id)) s += 1;
    if (film.year && seed.year) s -= Math.abs(film.year - seed.year) * 0.08;
    s += Math.log2(1 + film.popularity) * 0.6;
    return s;
  }

  /** Orders films for display. */
  function rankFilms(films, i, seed) {
    const out = films.slice();
    if (seed) {
      for (const f of out) f.score = similarity(f, seed, i);
      out.sort((a, b) => b.score - a.score);
    } else if (i.awards.length && !i.trueStory && !i.auteur && !i.genres.length && !i.countries.length) {
      // A list of prize winners: most recent first.
      out.sort((a, b) => (b.year || 0) - (a.year || 0) || b.popularity - a.popularity);
    } else {
      out.sort((a, b) => b.popularity - a.popularity);
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Matching with the site's torrents                                    */
  /* ------------------------------------------------------------------ */
  /** Does a parsed release name (see parser.js) belong to this film? */
  function releaseMatchesFilm(p, film, normalizeTitle) {
    if (p.season !== null && p.season !== undefined) return false;
    if (film.year && p.year && Math.abs(film.year - p.year) > 1) return false;
    const names = new Set(film.titles.map(normalizeTitle).filter((t) => t.length >= 2));
    const rel = [p.title, p.altTitle].filter(Boolean).map(normalizeTitle);
    for (const r of rel) {
      if (names.has(r)) return true;
      // "Parasite" vs "Parasite (Gisaengchung)" kind of differences, same year required.
      if (film.year && p.year === film.year) {
        for (const n of names) {
          const [a, b] = n.length < r.length ? [n, r] : [r, n];
          if (a.length >= 6 && b.startsWith(a + " ")) return true;
        }
      }
    }
    return false;
  }

  /**
   * Search terms to type in the site's search box, most useful first:
   * "title year" is precise even for short titles ("Amour 2012"), the title
   * alone catches releases dated a year later than the festival.
   */
  function searchTerms(film) {
    const titles = [...new Set(film.titles.filter((t) => LATIN.test(t)).map((t) => t.replace(/\s*[:–—-]\s.*$/, "").trim()).filter((t) => t.length >= 2))].slice(0, 2);
    if (!film.year) return titles;
    return [...titles.map((t) => t + " " + film.year), titles[0]].filter(Boolean);
  }

  /* ------------------------------------------------------------------ */
  /* Orchestration                                                        */
  /* ------------------------------------------------------------------ */
  /**
   * Runs an intent against Wikidata.
   * @param {object} i intent
   * @param {(query:string)=>Promise<object[]>} sparql returns the result bindings
   * @returns {Promise<{films:object[], seed:object|null, seedFilm:object|null, error?:string}>}
   */
  async function discover(i, sparql, { max = 120 } = {}) {
    let seed = null;
    let seedFilm = null;
    let ids = [];
    if (i.similarTo) {
      const id = pickLookup(i.similarTo, await sparql(lookupQuery(i.similarTo, "film")));
      if (!id) return { films: [], seed: null, seedFilm: null, error: `Film « ${i.similarTo} » introuvable sur Wikidata.` };
      seed = parseSeed(id, await sparql(seedQuery(id)));
      [seedFilm] = parseFilms(await sparql(detailsQuery([id])));
      for (const q of similarQueries(seed, i)) {
        try {
          ids.push(...(await sparql(q)).map((b) => qid(val(b, "f"))));
        } catch (e) {
          // One kind of closeness timed out: the others still give results.
        }
      }
      if (!ids.length) return { films: [], seed, seedFilm, error: `Pas de film proche de « ${seedFilm ? seedFilm.title : i.similarTo} » trouvé.` };
    } else {
      let directorIds = [];
      if (i.director) {
        const id = pickLookup(i.director, await sparql(lookupQuery(i.director, "person")));
        if (!id) return { films: [], seed: null, seedFilm: null, error: `Réalisateur « ${i.director} » introuvable sur Wikidata.` };
        directorIds = [id];
      }
      if (!directorIds.length && !hasCriteria(i)) return { films: [], seed: null, seedFilm: null, error: "Je n'ai pas compris la demande." };
      ids = (await sparql(listQuery(i, { directorIds, limit: max * 2 }))).map((b) => qid(val(b, "f")));
    }
    ids = [...new Set(ids)].slice(0, seed ? 250 : max * 2);
    const films = [];
    for (let k = 0; k < ids.length; k += 100) films.push(...parseFilms(await sparql(detailsQuery(ids.slice(k, k + 100)))));
    // A film has several release dates (festival, countries, re-releases): the first one counts.
    let pool = films.filter((f) => !f.year || ((!i.yearFrom || f.year >= i.yearFrom) && (!i.yearTo || f.year <= i.yearTo)));
    if (seed && i.countries.length) {
      // "comme Parasite, mais français": the country is a requirement.
      const want = i.countries.map((c) => COUNTRIES[c].id);
      pool = pool.filter((f) => f.countries.some((c) => want.includes(c)));
    }
    const ranked = rankFilms(pool, i, seed).slice(0, max);
    for (const f of ranked) f.reason = reasonOf(f, i, seed);
    return { films: ranked, seed, seedFilm };
  }

  /** Ready-made searches (buttons). */
  const PRESETS = [
    { label: "🏆 Palmes d'or", query: "palme d'or" },
    { label: "🎬 Oscars du meilleur film", query: "oscar du meilleur film" },
    { label: "🌍 Oscars du film étranger", query: "oscar du film étranger" },
    { label: "📖 Histoires vraies primées", query: "histoire vraie primée" },
    { label: "🎭 Films d'auteur récents", query: "film d'auteur récent" },
    { label: "🇫🇷 César du meilleur film", query: "césar du meilleur film" },
    { label: "🔁 Comme Parasite", query: "comme Parasite" },
  ];

  const api = {
    AWARDS,
    COUNTRIES,
    GENRES,
    PRESETS,
    INTENT_SCHEMA,
    emptyIntent,
    fold,
    parseQuery,
    mergeIntents,
    hasCriteria,
    aiSystemPrompt,
    describeIntent,
    listQuery,
    lookupQuery,
    pickLookup,
    seedQuery,
    similarQueries,
    detailsQuery,
    parseSeed,
    parseFilms,
    rankFilms,
    reasonOf,
    releaseMatchesFilm,
    searchTerms,
    discover,
    qid,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CPBX_Discover = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
