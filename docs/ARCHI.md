# Parcelope — Architecture

Vite 8.3.8 + three 0.187.0 (épinglés), JavaScript ES modules, aucun autre paquet d'exécution. Tout servi depuis le site (jamais de CDN). Aucun `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write`/`eval`/`new Function`, aucun style ou script en ligne (CSP stricte) : DOM par `createElement` + `textContent`, styles dans des fichiers `.css` importés par JS (Vite les extrait en `<link>`). Les `element.style.x = …` en JS sont permis (CSSOM, non bloqué par la CSP).

## Arborescence et propriétaires
```
index.html               (principal) canvas #game, #ui, #touch, balises SEO
mentions-legales.html    (principal)
public/                  (principal) manifest, icônes, og.png, robots.txt
scripts/                 (principal) postbuild (sw.js), génération d'icônes
src/main.js              (principal) amorçage, états, câblage des modules
src/core/**              (principal) loop, input, events, rng, storage, i18n (moteur), quality
src/game/**              (principal) monde, physique, joueur, caméra, drones, modes, fantôme
src/audio/**             module AUDIO
src/ui/**                module INTERFACE (base.css existe déjà, à compléter)
src/i18n/**              module INTERFACE (en.js, fr.js)
src/progression/**       module PROGRESSION
src/lib3d/**             module BIBLIOTHÈQUE 3D
```
Un module ne modifie jamais un fichier hors de ses chemins. Il ne lit que les contrats ci-dessous.

## Bus d'événements (`src/core/events.js`)
`on(name, fn) → unsubscribe`, `off`, `emit(name, a, b, c)`. Événements émis par le jeu (principal) :

| Événement | Arguments | Sens |
|---|---|---|
| `run:start` | `{mode, levelId, seed, modifier}` | début de course (mode : `level`/`endless`/`daily`) |
| `run:end` | `RunResult` (voir plus bas) | fin de course |
| `run:pause` / `run:resume` | – | pause |
| `player:jump` | `{double:boolean, combo}` | saut |
| `player:land` | `{combo, edge:boolean, fall:number}` | atterrissage sur un toit |
| `player:slide` | – | glissade |
| `player:bounce` | `{combo}` | rebond sur store |
| `player:zip` / `player:unzip` | – | câble à linge |
| `player:fall` | – | chute dans une ruelle (−3 s) |
| `player:sprint` | `{on:boolean}` | sprint |
| `pickup:coin` | `{total}` | pièce |
| `pickup:bonus` | `{carried}` | colis bonus ramassé |
| `pickup:stamp` | `{levelId}` | timbre |
| `bonus:drop` | `{count}` | s'alléger |
| `drone:hit` | – | contact drone (colis éjecté) |
| `drone:near` | – | frôlement |
| `parcel:catch` / `parcel:lost` | – | rattrapage réussi / raté |
| `combo:bank` | `{combo, points}` | combo encaissé |
| `deliver` | `{index, total}` | dépôt (tournée/3 colis) |
| `timer:low` | `{left}` | < 10 s |
| `fx:big` | `{kind}` | grand moment (ralenti) |
| `ui:play` / `ui:replay` / `ui:next` / `ui:menu` / `ui:quit` | `{mode, levelId}` | demandes de l'interface au jeu |
| `ui:settings` | `Settings` | réglages modifiés (le principal applique qualité, entrées ; l'audio écoute ses volumes) |
| `input:device` | `(device, padType)` | `kb`/`touch`/`gamepad`, `xbox`/`ps`/`switch`/`generic` |
| `progress:levelup`, `progress:unlock`, `progress:achievement`, `progress:mission` | objets décrits par PROGRESSION | annonces (l'interface affiche, l'audio joue) |
| `i18n:change` | `lang` | langue |

### `RunResult`
```js
{ mode, levelId, seed, modifier, success:boolean, timeLeft, timeUsed, distance,
  coins, bonusDelivered, stamp:boolean, bestCombo, nearMisses, falls, score, stars /*0-3*/,
  almost:boolean, startedAt /*ms*/, durationMs }
```

## Contrats des modules

### PROGRESSION (`src/progression/index.js`)
```js
export function initProgression()            // charge + valide la sauvegarde
export function getSave()                    // copie en lecture (objet gelé)
export const LEVELS                          // tableau de 18 {id, district, nameKey, len, time, gap, drones, cables, awnings, bonus, wind, night, fog, stops, s2, s3, boss}
export function isLevelUnlocked(id)
export function applyRunResult(result)       // → {xpGained, coinsGained, levelUps:[], unlocks:[], achievements:[], missions:[], crates:number, newBest:boolean}
export function getMissions()                // 3 missions actives {id, textKey, vars, progress, goal, reward}
export function getDaily(date)               // {key, seed, modifier, best, attempts}
export function getStreak()                  // {days, claimedToday, nextReward}
export function claimStreak()                // → récompense
export function nextUnlock()                 // {labelKey, vars, progress 0..1}
export const SHOP                            // [{id, kind:'shoes'|'outfit'|'bag'|'trail', price, stats, color}]
export function buy(id) / equip(id) / openCrate()
export function getEquipped()                // {shoes, outfit, bag, trail} → stats appliquées par le jeu
export function getStats()                   // {jumpMul, slideMul, magnet, sprintMul, weightPenaltyMul}
export const ACHIEVEMENTS                    // 30 {id, nameKey, descKey, check(stats)}
export function getCollection()              // {owned, total, stamps, pct}
export function getSettings() / setSettings(partial)
export function exportCode() / importCode(code)   // code de transfert validé (base64url + somme de contrôle)
export function getGhost(levelId) / setGhost(levelId, samples)
```
Sauvegarde `localStorage['parcelope.save']`, format `{v:1, xp, level, coins, levels:{[id]:{stars,best,bestScore,stamp}}, owned:[], equipped:{}, achievements:[], missions:[], daily:{key,best,attempts}, streak:{last,days}, stats:{...}, settings:{...}}`. Lecture par `safeParse` (`src/core/storage.js`), validation de schéma champ par champ, bornage (`clampInt`), rejet de `__proto__`/`constructor`/`prototype`, retour propre à zéro si corrompue. Écriture à chaque événement significatif (atomique : chaîne complète en une fois). Fantômes dans `parcelope.ghost.<id>` (tableau compact de nombres, ≤ 2 000 échantillons).

### INTERFACE (`src/ui/index.js`)
```js
export function initUI({ getProgress /* = module progression */, game /* {state, mode, levelId} lecture */ })
export function showScreen(name, data)  // 'home'|'levels'|'endless'|'daily'|'shop'|'collection'|'achievements'|'settings'|'pause'|'results'|'none'
export function hud                     // {show(), hide(), update(h)} ; h = {time, score, coins, combo, carried, sprint 0..1, distance, total, toast?}
export function announce(textKey, vars, kind)  // bandeau + sous-titre (accessibilité)
export function setDeviceIcons(device, padType)
```
L'interface émet `ui:*` et n'appelle jamais le jeu directement. Accueil : la scène 3D du jeu tourne derrière (le principal anime une caméra d'attente). Gros bouton **Jouer** → `ui:play {mode:'level', levelId: prochain niveau}`. Textes via `t()` ; dictionnaires plats `src/i18n/en.js` et `fr.js` (`export default {key: 'text'}`). Pied de page discret : lien `/mentions-legales` et « Jeu indépendant, sans lien avec Rockstar Games ni Take-Two Interactive. » (FR) / « Independent game, not affiliated with Rockstar Games or Take-Two Interactive. » (EN). Carte de score partageable : Web Share API sinon copie dans le presse-papiers, avec l'URL `https://<site>/?d=<YYYY-MM-DD>` pour le défi.

### AUDIO (`src/audio/index.js`)
```js
export function initAudio()             // crée le graphe à la demande ; écoute le bus d'événements
export function unlockAudio()           // appelé par le principal au premier geste (pointerdown/keydown/touchend/gamepad)
export function setVolumes({master, music, sfx})  // 0..1
export function musicState(name)        // 'menu'|'run'|'results'|'off'
export function setIntensity(x)         // 0..1 (chrono, combo)
export function setPaused(bool)
```
L'audio s'abonne lui-même aux événements du tableau ci-dessus. Aucun fichier son : tout synthétisé (oscillateurs, bruit, enveloppes). Budget : < 40 nœuds actifs, aucune allocation de nœud par image (pools).

### BIBLIOTHÈQUE 3D (`src/lib3d/index.js`)
```js
export const PALETTE                     // couleurs maison
export function createLopi()             // {group, setPose(p), update(dt, s)} ; s = {speed, air, sliding, zipping, carried, sprint, outfitColor, bagColor, trailColor}
export function createDroneMesh(capacity)        // InstancedMesh(es) + setInstance(i, pos, rotY, t, active)
export function createBuildingSet(capacity)      // {meshes:[...], setBuilding(i, x, z, w, d, h, colorIndex, roofKind), hide(i), count}
export function createProps(capacity)    // {tanks, antennas, chimneys, awnings, cables, laundry} instanciés ; setX(i, …)
export function createPickups(capacity)  // {coins, bonus, stamps} instanciés + update(t)
export function createSky(night)         // dôme dégradé (ShaderMaterial maison, pas d'injection <style>)
export function createSea()              // plan à vertex animés + update(t)
export function createParticles(max)     // Points pool : burst(pos, color, n, speed), update(dt)
export function createMarker()           // cercle lumineux de livraison + flèche de direction
export function createBlobShadow()       // ombre ronde + marqueur d'atterrissage
export function disposeAll()
```
Géométries procédurales, textures canvas (`CanvasTexture`), `MeshLambertMaterial`/`MeshBasicMaterial`, `InstancedMesh` partout où un objet se répète. Aucun asset tiers.

## Monde et physique (principal)
- Axe de course : −Z ; X latéral (bande ±9 m) ; Y haut ; rue à y = 0.
- Toit = AABB `{x, z0, z1, w, h}` ; plateforme = haut du bâtiment. Générateur seedé (`makeRng`) par niveau : séquence de toits, écarts ≤ capacité de saut, éléments placés selon la table du niveau.
- Pas fixe 1/60 s (`loop.js`), interpolation au rendu. Gravité 30 m/s², vitesse de course 9 m/s (sprint 12,5), saut 11 m/s, double saut 9,5 m/s, coyote 0,1 s, buffer 0,12 s.
- Collisions : pied contre dessus des toits (atterrissage), corps contre faces (blocage), sphère contre pickups/drones.
- Mode test `?test=1` : `window.__PARCELOPE_TEST__ = {info:()=>renderer.info, inject:(obj)=>…, state:()=>…}` ; aucun avantage, aucune soumission en ligne, aucune écriture de record.

## Paramètres d'URL
`?d=YYYY-MM-DD` (défi d'une date, regex `^\d{4}-\d{2}-\d{2}$`, ±1 jour de la date courante seulement), `?test=1` (regex `^1$`). Tout le reste ignoré.

## Budgets
- 60 i/s PC, ≥ 30 i/s téléphone milieu de gamme ; < 150 appels de dessin ; aucune allocation par image (vecteurs temporaires réutilisés, pools).
- Chargement initial < 3 Mo compressé (three tree-shaké ≈ 170 ko gz).
- 3 préréglages (`low`/`medium`/`high`) détectés, réglables ; résolution dynamique.

## PWA
`public/manifest.webmanifest`, icônes PNG générées (192, 512, maskable), `sw.js` généré au build (précache versionné par hachage, même origine uniquement, nettoyage des anciens caches, mise à jour au prochain chargement).

## Tests
- Bot Playwright (`qa/bot.mjs`) : charge `?test=1`, clique Jouer, injecte des sauts réguliers, vérifie la fin de course, les erreurs console, `renderer.info.render.calls`.
- Chromium + WebKit, viewport téléphone avec `hasTouch`, hors ligne (`context.setOffline(true)` après première visite), manette simulée (injection).
- `grep` interdit : `innerHTML|outerHTML|insertAdjacentHTML|document.write|eval(|new Function`.
- `npm audit` sans faille haute/critique.

## Mode test réellement livré (pour la QA)
`?test=1` expose `window.__PARCELOPE_TEST__` (gelé) : `info()` (appels de dessin, triangles), `inject({moveX, primary, secondary, tertiary, sprint, pause…})` (remplace les entrées ; `inject(null)` rend la main), `state()` ({state, mode, x, y, z, vy, jumps, zip, time, over, success, ground, falls}), `world()` (toits `[x, z0, z1, w, h]`), `start(levelId)` (lance une livraison, même verrouillée, résultats jamais enregistrés), `fps()`. En mode test : pas de service worker, `applyRunResult` ignoré. Bot de référence : `qa/bot.cjs` (`NODE_PATH=… node qa/bot.cjs <url> chromium|webkit [mobile] [niveau]`). Simulation pure sans navigateur : `node qa/simtest.mjs` (18/18 niveaux finissables). Autotest progression : `node src/progression/selftest.mjs`.
Axe de course réel : +Z (ARCHI initial disait −Z). Vitesse 10 m/s.
