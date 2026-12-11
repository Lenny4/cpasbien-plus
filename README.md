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
- vers `youtube.com`, uniquement à l'ouverture d'une fiche de film et si l'option bande-annonce est active : la recherche envoyée contient le titre du film, son année et « bande annonce », sans vos cookies YouTube.

## Installation

| Système | Navigateur | Mises à jour | Méthode |
|---|---|---|---|
| Ubuntu / Linux | Chrome, Chromium | ✅ automatiques | [ci-dessous](#ubuntu--linux-chrome) |
| Windows | Chrome, Edge, Brave | ❌ manuelles | [ci-dessous](#windows-chrome-edge-brave) |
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

Sous Windows, Chrome n'autorise les extensions hors Chrome Web Store qu'en **mode développeur**, sans mise à jour automatique (l'installation automatique utilisée sous Linux y est réservée aux ordinateurs d'entreprise).

**Installer**

1. Téléchargez `cpasbien-plus-chrome-x.y.z.zip` depuis la [dernière release](https://github.com/Lenny4/cpasbien-plus/releases/latest).
2. Clic droit sur le zip → **Extraire tout…** → choisissez un dossier **que vous garderez**, par exemple `C:\Users\<vous>\Documents\cpasbien-plus`.
   Chrome lit l'extension directement dans ce dossier : s'il est supprimé ou déplacé, l'extension disparaît.
3. Ouvrez `chrome://extensions` (Edge : `edge://extensions`, Brave : `brave://extensions`).
4. Activez le **Mode développeur** (interrupteur en haut à droite ; dans Edge, en bas à gauche).
5. Cliquez sur **Charger l'extension non empaquetée** et sélectionnez le dossier de l'étape 2 (celui qui contient `manifest.json`).
6. Épinglez l'icône Cpasbien+ via l'icône puzzle 🧩 de la barre d'outils pour accéder aux réglages.

**Mettre à jour**

1. Téléchargez le zip de la [dernière release](https://github.com/Lenny4/cpasbien-plus/releases/latest).
2. Extrayez-le **dans le même dossier** en remplaçant les fichiers existants.
3. Dans `chrome://extensions`, cliquez sur ↻ sur la carte Cpasbien+, puis rechargez la page du site.

Vos réglages sont conservés tant que le dossier ne change pas d'emplacement.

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
scripts/make_icons.py Génère les icônes (Pillow)
tests/               Tests du parseur (node --test, sans dépendance)
```

## Le site a changé et l'extension ne marche plus ?

Ouvrez une issue avec l'adresse du site et ce qui ne marche plus. Les points d'accroche sont regroupés dans `src/content.js` (`detectSite`, `detectWrapper`, `readRows`, `parseDetail`) : c'est en général là qu'il faut adapter un sélecteur.

## Avertissement

Ce projet ne fait qu'améliorer l'affichage d'un site tiers ; il n'héberge, ne référence et ne distribue aucun contenu, et n'est pas affilié au site. Respectez la législation de votre pays en matière de droit d'auteur.

## Licence

[MIT](LICENSE)
