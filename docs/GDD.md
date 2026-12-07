# Parcelope — Game Design Document

Coursier-parkour sur les toits de **Port Pastel**, ville balnéaire inventée. On incarne **Lopi**, livreuse en baskets à ressorts. Jeu web 3D gratuit, tout public, sans compte, jouable partout (clavier/souris, tactile, manette), installable et hors ligne.

Lien GTA 6 (indirect, sourcé dans `CONCEPT.md`) : GTA 6 est sorti le 19/11/2026 sur PS5/Xbox seulement, 79,99-99,99 $, 212 Go, PEGI 18, 30 i/s verrouillés, sauvegardes perdues au lancement. Parcelope sert ceux qui en sont exclus (PC, téléphone, tablette, jeunes) et fait l'inverse sur la fluidité (60 i/s visés), la fiabilité (sauvegarde à chaque événement + code d'export) et la gratuité (tout se débloque en jouant).

## 1. Boucle de jeu (45-120 s)
1. La course démarre à l'arrivée (moins de 5 s après le clic sur **Jouer**). Lopi court seule vers l'avant (axe -Z).
2. Le joueur oriente Lopi latéralement, saute (double saut en l'air), glisse sous les obstacles / plonge en l'air, sprinte (jauge).
3. Éléments du parcours : toits à hauteurs variables, **câbles à linge** (glisse automatique en tyrolienne, saut pour en sortir), **stores-trampolines** (rebond haut), **cheminées** (obstacle à sauter ou contourner), **pièces** (Pastels), **colis bonus** (option risque/récompense), **timbres** cachés (1 par course), **drones-pigeons** (patrouille, piqué).
4. **Colis bonus** : +gains à la livraison, mais chacun réduit la hauteur de saut de 6 % et la durée de glissade (max 3). Touche **s'alléger** : les lâche (perdus).
5. Erreur jamais fatale : chute dans une ruelle → réapparition sur le dernier toit, −3 s ; contact drone → le colis principal saute en l'air devant, **2 s** pour le rattraper (sinon −3 s, il revient).
6. Arrivée : balcon du client (cercle lumineux). Résultat : temps restant, pièces, colis bonus livrés, meilleur combo, étoiles (1 = livré, 2 = temps ≥ seuil 2, 3 = temps ≥ seuil 3 ; seuils par niveau).
7. Écran résultat → **Encore** (même course) ou **Suivante**, d'un geste (Entrée / A / tap).
8. Temps écoulé → échec : « Livraison ratée » + bonus « presque » si l'arrivée était à moins de 15 % de la distance (pièces de consolation ×2).

### Score et combos
- Points : pièce 10, colis bonus livré 150 chacun, timbre 300, temps restant 20/s, combo.
- **Combo aérien** : chaque action sans toucher le sol d'un toit (saut, double saut, câble, rebond de store, frôlement) ajoute +1 ; à l'atterrissage, combo × 25 points, notes de marimba qui montent.
- **Presque** : frôler un drone (< 1,2 m sans contact) = « Frôlé ! » +50 ; atterrir à moins de 0,6 m du bord = « Au bord ! » +40.
- Grands moments (combo ≥ 5, rattrapage du colis, livraison 3 étoiles) : ralenti 0,35 s à 40 %, secousse, particules, vibration.

## 2. Contrôles
| Action | Clavier/souris | Tactile (paysage) | Manette |
|---|---|---|---|
| Orienter | A/D, Q/D, ←/→ | stick virtuel (moitié gauche) | stick gauche / croix |
| Sauter / double saut | Espace, ↑, Z/W, clic gauche | bouton A (grand, bas droite) | A / Croix / B(Switch) |
| Glisser / plonger | S, ↓ | bouton B | B / Rond |
| Sprint | Shift | stick poussé vers le haut | RB/LB, RT |
| S'alléger | E / F | bouton C | X/Y |
| Pause | Échap, P | bouton pause (haut droite) | Start/Options/+ |
| Rejouer | Entrée | bouton Encore | A |
Saut mémorisé 120 ms, coyote time 100 ms. Icônes de boutons adaptées au dernier périphérique (Xbox / PlayStation / Switch / clavier).

## 3. Niveaux (18 livraisons, 3 quartiers)
Table de paramètres dans `src/progression/levels.js` : `len` (m), `time` (s), `gap` (écart moyen m), `drones`, `cables`, `awnings`, `bonus`, `wind`, `night`, `fog`, `s2`/`s3` (seuils de temps restant).

| # | Quartier | Nom | Nouveauté | len | time | gap | drones |
|---|---|---|---|---|---|---|---|
| 1 | Port | Premier colis | saut (tutoriel fondu) | 260 | 60 | 2,5 | 0 |
| 2 | Port | Double saut | double saut, cheminées | 320 | 60 | 3,5 | 0 |
| 3 | Port | Linge au vent | câbles à linge | 380 | 65 | 3,5 | 1 |
| 4 | Port | Stores | stores-trampolines | 420 | 70 | 4 | 2 |
| 5 | Port | Lourd sac | colis bonus | 460 | 70 | 4 | 3 |
| 6 | Port | Grand Pigeon | poursuite de drone géant | 520 | 75 | 4,5 | 5 |
| 7 | Vieille Ville | Ruelles | toits étroits | 520 | 75 | 4 | 3 |
| 8 | Vieille Ville | Tuiles | toits plus bas/hauts | 560 | 80 | 4,5 | 4 |
| 9 | Vieille Ville | Lanternes | nuit | 580 | 80 | 4,5 | 4 |
| 10 | Vieille Ville | Rival | fantôme rival | 600 | 80 | 5 | 4 |
| 11 | Vieille Ville | Vent de mer | vent latéral | 620 | 85 | 5 | 5 |
| 12 | Vieille Ville | Grand Pigeon II | drones rapides | 660 | 85 | 5 | 7 |
| 13 | Phares | Grands écarts | écarts longs | 640 | 85 | 5,5 | 4 |
| 14 | Phares | Tyroliennes | longs câbles | 700 | 90 | 5,5 | 5 |
| 15 | Phares | Rafales | vent fort | 700 | 90 | 5,5 | 6 |
| 16 | Phares | Brume | brouillard | 740 | 95 | 6 | 6 |
| 17 | Phares | Trois colis | 3 arrêts | 800 | 100 | 6 | 7 |
| 18 | Phares | Grande Tournée | finale | 900 | 110 | 6 | 9 |

Déblocage : niveau N+1 dès que N est livré ; quartiers 2 et 3 demandent aussi 10 et 24 étoiles.

**Tournée sans fin** : toits générés sans fin, chrono 30 s rechargé de +12 s à chaque dépôt (tous les 220 m), difficulté qui monte à chaque dépôt, multiplicateur ×(1 + 0,5 par colis bonus porté). Fin quand le chrono tombe à 0.
**Défi du jour** : graine = date UTC, même parcours pour tous, 600 m, + modificateur du jour (vent fort / nuit / drones rapides / gravité légère / brume), meilleur des essais, record local, carte de score partageable.

## 4. Difficulté
Monte vite mais laisse gagner : niveaux 1-3 impossibles à rater (temps large, aucun trou sans toit de secours), écart moyen +0,2 m par niveau, drones à partir du 3, vent au 11, plafond d'écart 7 m (saut simple = 5,4 m, double = 8,5 m à vitesse de course).

## 5. Progression
- **XP** : score / 10 par course. Niveau n → n+1 : `60 + 40·n` XP. Niveaux 1-30. Niveau 2 dès la 1re course.
- **Pastels** (monnaie) : pièces ramassées + 20 par étoile + 50 par colis bonus livré. Jamais d'argent réel. Mention : « Tout se débloque en jouant. »
- **Boutique** (Pastels) : baskets (Ressort 0 / Plume 400 : +8 % saut / Glisse 700 : glissade +40 % / Aimant 1 000 : aimant à pièces / Fusée 2 500 : sprint +30 %), tenues (6 couleurs, 150-600), sacs (4, 200-900 ; « Sac renforcé » réduit la pénalité de poids de moitié), traînées (5, 300-1 200).
- **Caisses** : 1 caisse à chaque 3e étoile d'un niveau, chaque palier de niveau XP pair, jour 7 de la série ; contenu = Pastels ou objet cosmétique non possédé. Gagnées en jeu uniquement.
- **Missions actives** : 3 à la fois (ex. « Livrer 2 colis bonus », « Combo de 6 », « Ramasser 80 pièces »), remplacées dès qu'accomplies, récompense 60-150 Pastels.
- **Série de jours** : 1 caisse/jour joué ; J1 50, J2 75, J3 100, J4 125, J5 150, J6 200, J7 basket exclusive « Aube ».
- **Succès** : 30 (premier colis, 3 étoiles partout, combo 10, 10 s en l'air cumulées, 50 timbres…).
- **Collection** : objets + timbres (18) ; pourcentage d'achèvement affiché.
- **Record personnel** par niveau, fantôme du record sur chaque course rejouée.
- Barre « prochain déblocage » toujours visible au menu et au résultat.

## 6. Écrans
Accueil (scène 3D vivante, **Jouer** géant) → partie → pause → résultat → rejouer. Menu : Livraisons (carte des 18 niveaux), Tournée sans fin, Défi du jour, Boutique, Collection, Succès, Réglages (langue, volumes, qualité, sensibilité, inversion Y, taille HUD, sous-titres, mouvement réduit, vibrations), À propos / mentions légales.

## 7. Direction artistique
Low-poly pastel ensoleillé : façades saumon `#f4a58a`, menthe `#9fe0c4`, citron `#f6e27a`, lilas `#c6b5ef`, ciel dégradé pêche-turquoise, mer turquoise `#3fc1c9`. Toits crème avec citernes, antennes, linge. Lopi : capsules, écharpe corail qui flotte, sac qui grossit. Drones-pigeons : polyèdres gris avec hélices, comiques. Ombre en blob sous Lopi + marqueur d'atterrissage. UI en grosses pastilles arrondies, police système ronde, contrastes AA.

## 8. Direction sonore
WebAudio uniquement : sauts en notes de marimba (gamme pentatonique qui monte avec le combo), pièces en carillon, rebond de store « boing », vent en bruit filtré, drones bourdonnants, mouettes synthétisées, musique générative ukulélé-synthé (accords I-V-vi-IV en do/la, tempo 112) dont l'intensité suit le chrono restant.
