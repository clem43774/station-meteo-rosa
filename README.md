# station-meteo-rosa

## Vitrine TV (`vitrine.html`)

Page unique, sans installation, qui diffuse en boucle sur la TV du collège : photos, vidéos, PDF (une diapo par page), menu de la cantine, flash info, météo de Lisses, coin culture (heure du monde, vocabulaire anglais/espagnol/allemand), anniversaires des élèves, alertes météo, Ligue 1, prochains bus et compte à rebours des vacances.

- **Régie** : ouvrir la page, ajouter les médias, tout se règle dans **⚙ Réglages** (onglets Diaporama, Écran, Horaires, Cantine, Flash info, Anniversaires, Tableur).
- **Diffusion** : bouton **📺 Lancer la diffusion** (ou touche `T`). Pour un PC branché à la TV, activer « Lancer la lecture à l'ouverture » et « Ouvrir directement en mode diffusion », ou ouvrir `vitrine.html?tv`.
- Les médias et réglages sont stockés dans le navigateur. **Réglages › Diaporama › Exporter** permet de recopier réglages, menus et flash infos sur un autre poste.
- **Affiches** : bouton **🎨 Créer une affiche** (titre, texte, ligne du bas, pictogramme, image facultative, 7 jeux de couleurs, 3 dispositions). Le texte s'ajuste tout seul à la taille de l'écran. ✎ sur la vignette pour la durée, les dates et les créneaux.
- **Diapos automatiques** (Réglages › Diaporama) : menu du jour, météo détaillée, Ligue 1, anniversaires du jour, compte à rebours, prochains bus, agenda du collège. Elles se mettent à jour seules et sont sautées quand elles n'ont rien à montrer.
- **Anniversaires** : saisie élève par élève ou import d'une liste (copier-coller depuis un tableur ou fichier CSV : `nom ; classe ; jj/mm/aaaa`). Encadré « Joyeux anniversaire » à l'écran ; les anniversaires du week-end sont fêtés le vendredi (ou le lundi, au choix).
- **Services en ligne, sans clé ni inscription** :
  - météo : [Open-Meteo](https://open-meteo.com) (actuel, heure par heure, 5 jours) — rafraîchie toutes les 15 min, gardée en mémoire si internet coupe ;
  - Ligue 1 : données publiques ESPN (classement, journée en cours, prochaine journée, scores en direct rafraîchis chaque minute pendant les matchs) ;
  - vigilance Météo-France de l'Essonne : publiée toutes les 30 min dans `data/vitrine.json` par la tâche GitHub `vitrine-donnees.yml` (source : flux public MeteoAlarm, illisible directement par une page web), complétée par des alertes calculées d'après les prévisions (rafales ≥ 80 km/h, chaleur ≥ 35 °C, froid ≤ −7 °C, neige, verglas, orages, pluie ≥ 30 mm) ;
  - vacances scolaires zone C (académie de Versailles) : data.education.gouv.fr, avec `data/vitrine.json` en secours ;
  - bus : arrêts et lignes en open data Île-de-France Mobilités ; **horaires prévus sans clé**, extraits chaque jour de l'offre horaires GTFS d'IDFM par la tâche GitHub `vitrine-bus.yml` (arrêts à moins de 3 km du collège, fichier `data/bus.json` publié sur la branche `donnees-bus`) ; temps réel en option avec une clé gratuite PRIM (compte sur prim.iledefrance-mobilites.fr), à coller dans Réglages › Diaporama › Prochains bus.
- **Horaires** :
  - veille automatique en mode diffusion (écran noir hors des heures de cours, le week-end, pendant les vacances et les jours fériés ; une touche ou la souris rallume 10 min) ;
  - créneaux horaires (accueil, récrés, midi…) : chaque diapo peut être réservée à certains créneaux, et un créneau « exclusif » ne montre que ses diapos.
- **Comptes à rebours** (Réglages › Flash info) : jours de cours avant les vacances et événements saisis (brevet…), dans le bandeau et en diapo.
- **Tableur partagé** (Réglages › Tableur) : un Google Sheets rempli à plusieurs, relu par la TV toutes les 10 minutes. Modèle : [`modele-tableur-vitrine.xlsx`](modele-tableur-vitrine.xlsx) (l'ouvrir dans Google Drive puis « Fichier › Enregistrer au format Google Sheets »), à partager « Tous les utilisateurs disposant du lien » en lecture. Onglets reconnus :

  | Onglet | Colonnes (obligatoires en gras) |
  |---|---|
  | Flash info | **Message**, Du, Au |
  | Menus | **Date**, Entrée, **Plat**, Accompagnement, Fromage, Dessert |
  | Anniversaires | Prénom, **Nom**, Classe, **Date de naissance** |
  | Agenda | **Date**, Heure, Fin, **Événement**, Lieu |

  Les données saisies dans la page restent affichées en plus ; un menu du tableur passe avant celui saisi dans la page pour le même jour.
- **Agenda** : diapo « Agenda du collège » (7, 14 ou 31 jours) et événements du jour dans le flash info. Sources : l'onglet « Agenda » du tableur et, en option, un calendrier iCal (voir plus bas).
- **Réglages › Diaporama › État des services** affiche un voyant par service et un bouton « Tester maintenant » pour vérifier depuis le réseau du collège.

### Tâches GitHub automatiques

Elles tournent depuis la branche `main` (onglet **Actions** du dépôt, bouton « Run workflow » pour un lancement immédiat) :

| Tâche | Fréquence | Produit |
|---|---|---|
| `vitrine-donnees.yml` | toutes les 30 min | `data/vitrine.json` : vigilance Météo-France de l'Essonne + vacances zone C + agenda iCal (si le secret `AGENDA_ICAL` existe) |
| `vitrine-bus.yml` | 2 fois par jour | `data/bus.json` sur la branche `donnees-bus` : horaires prévus des bus autour du collège |

### Agenda iCal (facultatif)

Pour reprendre un Google Agenda ou le calendrier de l'ENT : copiez son adresse au format iCal (Google Agenda : Paramètres de l'agenda › « Adresse publique au format iCal » ou « Adresse secrète au format iCal »), puis dans le dépôt GitHub : **Settings › Secrets and variables › Actions › New repository secret**, nom `AGENDA_ICAL`, valeur = l'adresse. La tâche `vitrine-donnees.yml` recopie alors les événements des 60 prochains jours (titre, heure, lieu) dans `data/vitrine.json`.

⚠️ Le dépôt est public : ces événements deviennent lisibles par tous. N'utilisez qu'un calendrier dont le contenu peut être public (sorties, réunions de parents, examens…), jamais de nom d'élève.

### Mises à jour automatiques et relance de secours

- La page porte un numéro de version. Si la TV ouvre la page **depuis une adresse web**, chaque nouvelle version publiée s'installe toute seule (rechargement à un moment calme : veille, écran d'attente ou passage à la diapo suivante, jamais quand quelqu'un se sert de la régie). Le plus simple : activer GitHub Pages (**Settings › Pages › Deploy from a branch › `main` / root**) et ouvrir `https://clem43774.github.io/station-meteo-rosa/vitrine.html?tv` sur la TV. Les médias et réglages, rangés dans le navigateur, sont liés à l'adresse : il faut les réimporter une fois (Réglages › Diaporama › Exporter / Importer) si l'adresse change.
- Si la page est un **fichier** sur l'ordinateur, elle ne peut pas se remplacer seule : Réglages › Diaporama affiche alors « Nouvelle version disponible » avec un lien de téléchargement.
- Relance de secours : une diapo qui ne passe plus est sautée ; après 3 blocages en 30 minutes, ou si la mémoire du navigateur sature, la page se relance et reprend la diffusion là où elle en était. Option « Relancer la page chaque nuit » (activée par défaut).
- Une page web ne peut pas se relancer si le navigateur entier a planté. Pour une TV, lancez le navigateur en **mode kiosque** : plein écran permanent, que les relances automatiques conservent (le plein écran du bouton « Lancer la diffusion », lui, se perd à chaque rechargement ; les relances non urgentes attendent alors la veille). Raccourci Windows pour Chrome ou Edge :

  ```
  "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --autoplay-policy=no-user-gesture-required "https://clem43774.github.io/station-meteo-rosa/vitrine.html?tv"
  ```

  Placé dans le dossier « Démarrage » de Windows (touches Windows + R, `shell:startup`), il relance aussi la diffusion après une coupure de courant. Alt + F4 pour quitter le mode kiosque.
