# Cpasbien+

Extension **Chrome / Firefox** qui rend le site Cpasbien enfin agréable à utiliser.

➡️ **[Installation](#installation)** : [Ubuntu / Linux](#ubuntu--linux-chrome) · [Windows](#windows-chrome-edge-brave) · [Firefox](#firefox-tous-systèmes)

| Avant | Après |
|---|---|
| Une liste de noms de fichiers illisibles (`The.Raid.2026.FRENCH.1080p.WEB.H264-SUPERFLU`) | Une grille d'**affiches** avec des titres propres |
| Le même film affiché 3, 4, parfois 19 fois (une ligne par torrent) | **Une seule carte par film**, avec toutes ses versions regroupées |
| Il faut ouvrir chaque fiche pour savoir ce qu'on télécharge | Qualité (4K / 1080p / 720p, HDR), langue (MULTI, VF, VOSTFR), source et codec en badges |
| Pagination de 50 lignes | Défilement infini |
| Un clic n'importe où ouvre une pub en popup | Les calques invisibles « piège à clic » et les pubs sont neutralisés |

## Fonctionnalités

- **Affiches** : récupérées depuis la fiche de chaque torrent (chargées seulement quand elles apparaissent à l'écran, puis gardées en cache 30 jours).
- **Regroupement des versions** : `The.Raid.2026.French.WEBRIP`, `The.Raid.2026.FRENCH.1080p.WEB.H264` et `The.Raid.2026.French.720P.WEBRIP` deviennent une seule carte « The Raid · 2026 · 3 versions ». Les séries sont regroupées par saison (les épisodes sont listés dans la fenêtre de détail). Un film publié tantôt sous son titre original, tantôt sous son titre français (« Avatar Fire And Ash » / « Avatar : De feu et de cendres ») est aussi regroupé, si l'année est la même.
- **Fenêtre de détail** au clic sur une carte : grande affiche, synopsis, genres, et un tableau de toutes les versions (taille, seeders, leechers) avec un bouton **⬇ Torrent** direct pour chacune.
- **Autres versions** : à l'ouverture d'un film, l'extension lance une recherche sur le site avec son titre (et son titre français) et ajoute les versions qui n'étaient pas sur la page, marquées « + recherche ».
- **Bande-annonce** : la bande-annonce YouTube du film (en VF quand le titre français est connu) s'affiche dans la fenêtre de détail ; elle démarre automatiquement à l'ouverture de la fiche (désactivable dans les réglages ; sinon elle se lance au clic sur ▶), via `youtube-nocookie.com`.
  Ctrl/Cmd + clic ou clic molette ouvre toujours la fiche d'origine dans un nouvel onglet.
- **✨ Découvrir** : un panneau en haut des listes pour chercher des films en langage courant : « histoire vraie oscarisée », « film coréen primé comme Parasite », « palme d'or années 2000 », « films de Bong Joon-ho », « polar scandinave récent »… Boutons tout prêts : Palmes d'or, Oscars, César, histoires vraies, films d'auteur, « comme Parasite ».
  - Les films viennent de **[Wikidata](https://www.wikidata.org)** (base libre et gratuite, sans compte ni clé) : prix (Palme d'or, Oscars, Lion d'or, Ours d'or, César, Golden Globes, BAFTA), films en compétition, biopics et films inspirés de faits réels, pays, genres, décennies, réalisateurs. « Comme X » cherche les films du même réalisateur, des mêmes genres et pays, ou primés dans le même genre.
  - L'extension cherche ensuite chaque film sur le site et affiche ceux qui y sont, sous forme de cartes habituelles (affiche, versions, ⬇ Torrent), avec la raison (« 🏆 Palme d'or 2019 », « 📖 histoire vraie », « même réalisateur »). Les autres sont listés à part, avec un lien vers Wikipédia.
  - **IA locale (facultative)** : sur Chrome 138+ avec un ordinateur compatible, la phrase est comprise par **Gemini Nano**, l'IA intégrée à Chrome, qui tourne sur l'ordinateur : gratuit et rien n'est envoyé à un serveur. Elle s'installe une fois depuis le menu de l'extension (« Installer l'IA locale », plusieurs Go). Sans elle (Firefox, ordinateur trop modeste), la phrase est analysée par mots-clés, ce qui couvre les prix, les histoires vraies, les pays, les genres, les décennies et « comme <film> ».
- **Filtres et tri** sur la page : recherche instantanée, qualité (4K / 1080p / 720p), langue (VF / MULTI / VOSTFR), tri par seeders, année, titre ou nombre de versions.
- **Défilement infini** sur les catégories, le top et les recherches. En revenant sur une liste avec le bouton Retour, les pages déjà chargées et la position sont restaurées.
- **Plus de pages de pub au clic** : le site charge un script « 1 clic » qui ouvre une page de pub (sites de rencontre, etc.) quand on clique sur un lien. L'extension intercepte les clics avant lui : les liens marchent normalement, mais les scripts de pub ne les voient jamais. Le calque transparent plein écran posé par le site est aussi désactivé.
- **Moins de pubs** : masque les bannières, le faux avertissement « VPN » et les encarts injectés périodiquement ; annule les remontées en haut de page qu'ils provoquent.
- **Sort du cadre à pubs** : si vous arrivez par une adresse du type `ww1.click/cpasbien/` (une page qui affiche le vrai site dans une iframe entourée de pubs), l'extension vous redirige directement vers le vrai site.
- **Lien « Ouvrir Cpasbien »** dans le popup, qui marche même quand le site change d'adresse : il passe par la page relais (`ww1.click/cpasbien/` par défaut), qui pointe toujours vers l'adresse actuelle. L'extension mémorise aussi la dernière adresse où elle a vu le site (lien de secours) et retient automatiquement toute nouvelle page relais par laquelle vous passez.
- Thème sombre (ou clair), taille des affiches réglable.

Tout se règle depuis l'icône de l'extension.

## Le site change d'adresse ? Pas de problème

Cpasbien change régulièrement de domaine (`cpasbien8.cc`, …) et passe par des pages relais (`ww1.click/cpasbien/`, …).
L'extension ne dépend **pas** de l'adresse : elle reconnaît le site à la structure de ses pages (formulaire de recherche, liste de torrents). Sur tous les autres sites, elle ne fait rien (elle vérifie deux sélecteurs et s'arrête).

C'est pour ça qu'elle demande l'accès à « tous les sites ». Elle n'a pas de serveur et pas d'analytics. Elle fait des requêtes :
- vers le site Cpasbien lui-même (fiches et recherche) et les images d'affiche qu'il référence ;
- vers `youtube.com`, uniquement à l'ouverture d'une fiche de film et si l'option bande-annonce est active : la recherche envoyée contient le titre du film, son année et « bande annonce », sans vos cookies YouTube ;
- vers `query.wikidata.org`, uniquement quand vous lancez une recherche dans le panneau « Découvrir » : les critères compris (prix, pays, années, titre du film cité…), sans cookies. La requête part de la page du site (Wikidata refuse celles qui viennent directement de l'extension), Wikidata voit donc le nom de domaine du site. Votre phrase elle-même n'est envoyée nulle part : elle est analysée par mots-clés ou par l'IA locale de Chrome, sur votre ordinateur.

## Installation

| Système | Navigateur | Mises à jour | Méthode |
|---|---|---|---|
| Ubuntu / Linux | Chrome, Chromium | ✅ automatiques | [ci-dessous](#ubuntu--linux-chrome) |
| Windows | Chrome, Edge, Brave | ✅ automatiques (au redémarrage du navigateur) | [ci-dessous](#windows-chrome-edge-brave) |
| Tous | Firefox | ❌ manuelles | [ci-dessous](#firefox-tous-systèmes) |

### Ubuntu / Linux (Chrome)

L'extension s'installe depuis les releases GitHub et **se met à jour toute seule** à chaque nouvelle version.

1. Ouvrez un terminal et lancez :

   ```bash
   wget https://raw.githubusercontent.com/Lenny4/cpasbien-plus/main/scripts/install-chrome-linux.sh
   sudo sh install-chrome-linux.sh
   ```

   Le script affiche `wrote /etc/opt/chrome/policies/managed/cpasbien-plus.json` puis `Done`.

2. Redémarrez Chrome (fermez **toutes** les fenêtres).
3. Vérifiez dans `chrome://extensions` : **Cpasbien+** apparaît, marquée comme installée par une règle. Si elle n'y est pas encore, ouvrez `chrome://policy` et cliquez sur **Actualiser les règles**.
4. Si vous aviez déjà installé l'extension en mode développeur, supprimez cette ancienne copie dans `chrome://extensions`.

C'est tout. Chrome vérifie les nouvelles versions toutes les quelques heures (pour forcer : mode développeur → **Mettre à jour** dans `chrome://extensions`).

<details>
<summary>Comment ça marche / désinstaller</summary>

Le script crée une *règle* Chrome (`/etc/opt/chrome/policies/managed/cpasbien-plus.json`, et l'équivalent pour Chromium s'il est installé) qui demande à Chrome d'installer l'extension depuis `releases/latest/download/updates.xml` et de la tenir à jour. Conséquences : l'extension ne peut pas être désactivée depuis `chrome://extensions`, et le menu de Chrome indique « Géré par votre organisation ».

Pour désinstaller :

```bash
sudo sh install-chrome-linux.sh --uninstall
```

puis redémarrez Chrome.
</details>

### Windows (Chrome, Edge, Brave)

Sous Windows, Chrome n'accepte les extensions hors Chrome Web Store qu'en **mode développeur** (l'installation automatique utilisée sous Linux y est réservée aux ordinateurs d'entreprise). Un petit script s'occupe du reste : il télécharge l'extension dans un dossier fixe et la met à jour chaque jour.

**Installer**

1. Ouvrez **PowerShell** (menu Démarrer → tapez `powershell` → Entrée) et collez :

   ```powershell
   powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/Lenny4/cpasbien-plus/main/scripts/install-windows.ps1 | iex"
   ```

   Pas besoin de droits administrateur. Le script télécharge la dernière version dans `%LOCALAPPDATA%\cpasbien-plus\extension`, crée une tâche planifiée « Cpasbien+ mise a jour » (une fois par jour) et copie le chemin du dossier dans le presse-papiers.

2. Ouvrez `chrome://extensions` (Edge : `edge://extensions`, Brave : `brave://extensions`).
3. Activez le **Mode développeur** (interrupteur en haut à droite ; dans Edge, à gauche).
4. Cliquez sur **Charger l'extension non empaquetée**, collez le chemin (Ctrl+V) dans la barre d'adresse de la fenêtre et validez le dossier.
5. Épinglez l'icône Cpasbien+ via l'icône puzzle 🧩 pour accéder aux réglages.

**Mises à jour** : automatiques. La tâche planifiée installe les nouvelles versions dans le même dossier ; elles sont prises en compte au **prochain redémarrage du navigateur** (ou tout de suite en cliquant sur ↻ sur la carte Cpasbien+ dans `chrome://extensions`). Journal : `%LOCALAPPDATA%\cpasbien-plus\update.log`.

<details>
<summary>Mettre à jour tout de suite / désinstaller / sans script</summary>

Forcer une vérification :

```powershell
powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\cpasbien-plus\update.ps1" -Mode update
```

Désinstaller (supprime la tâche planifiée et les fichiers ; retirez aussi l'extension dans `chrome://extensions`) :

```powershell
powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\cpasbien-plus\update.ps1" -Mode uninstall
```

Sans script : téléchargez `cpasbien-plus-chrome-x.y.z.zip` depuis la [dernière release](https://github.com/Lenny4/cpasbien-plus/releases/latest), extrayez-le dans un dossier que vous garderez, puis suivez les étapes 2 à 4. Pour mettre à jour, extrayez la nouvelle version dans le même dossier et cliquez sur ↻.
</details>

### Firefox (tous systèmes)

1. Téléchargez `cpasbien-plus-firefox-x.y.z.zip` depuis la [dernière release](https://github.com/Lenny4/cpasbien-plus/releases/latest).
2. Ouvrez `about:debugging#/runtime/this-firefox`.
3. **Charger un module complémentaire temporaire…** → choisissez le zip.
4. Dans `about:addons` → Cpasbien+ → **Permissions**, autorisez l'accès à tous les sites si ce n'est pas déjà fait.

> Un module chargé ainsi disparaît au redémarrage de Firefox. Pour une installation permanente, il faut une version signée par Mozilla (via [addons.mozilla.org](https://addons.mozilla.org/developers/), même en distribution non listée), ou Firefox Developer Edition / Nightly avec `xpinstall.signatures.required` à `false`.

### Depuis les sources

```bash
git clone https://github.com/Lenny4/cpasbien-plus.git
cd cpasbien-plus
npm test          # tests du parseur de noms de release
npm run build     # crée dist/cpasbien-plus-{chrome,firefox}-x.y.z.zip
```

### Publier une nouvelle version

```bash
npm run release -- 1.5.0
```

Met à jour la version (`manifest.json`, `package.json`), lance les tests, commite, crée le tag `v1.5.0` et pousse. GitHub Actions construit alors la release : zips Chrome/Firefox, `.crx` signé et `updates.xml` (le fichier que Chrome consulte pour les mises à jour). La signature utilise la clé privée stockée dans le secret `CRX_PRIVATE_KEY` du dépôt : c'est elle qui fixe l'identifiant de l'extension (`iainhcpemiohdbidmfobhlemfdclhjpp`). **Ne la perdez pas** : sans elle, impossible de publier une mise à jour que Chrome accepte.

### Développer

Pour développer, chargez directement le dossier `extension/` (Chrome : « Charger l'extension non empaquetée », Firefox : `manifest.json` dans `about:debugging`) puis rechargez la page après chaque modification.

## Structure

```
extension/
  manifest.json      Manifest V3, commun à Chrome et Firefox
  src/parser.js      Analyse des noms de release (titre, année, saison, qualité, langue…) et regroupement
  src/content.js     Détection du site, grille, fenêtre de détail, cache, défilement infini, anti-popup
  src/styles.js      CSS (injecté uniquement sur le site détecté)
  popup/             Réglages
  icons/
scripts/build.mjs    Construit les zips Chrome et Firefox (sans dépendance)
scripts/pack-crx.mjs Signe le paquet Chrome (.crx, format CRX3, sans dépendance)
scripts/update-manifest.mjs  Génère updates.xml (mises à jour automatiques de Chrome)
scripts/release.mjs  npm run release -- x.y.z
scripts/install-chrome-linux.sh  Installation Chrome Linux avec mises à jour automatiques
scripts/install-windows.ps1      Installation Windows + tâche planifiée de mise à jour
scripts/make_icons.py Génère les icônes (Pillow)
tests/               Tests du parseur (node --test, sans dépendance)
```

## Le site a changé et l'extension ne marche plus ?

Ouvrez une issue avec l'adresse du site et ce qui ne marche plus. Les points d'accroche sont regroupés dans `src/content.js` (`detectSite`, `detectWrapper`, `readRows`, `parseDetail`) : c'est en général là qu'il faut adapter un sélecteur.

## Avertissement

Ce projet ne fait qu'améliorer l'affichage d'un site tiers ; il n'héberge, ne référence et ne distribue aucun contenu, et n'est pas affilié au site. Respectez la législation de votre pays en matière de droit d'auteur.

## Licence

[MIT](LICENSE)
