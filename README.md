# station-meteo-rosa

## Vitrine TV (`vitrine.html`)

Page unique, sans installation, qui diffuse en boucle sur la TV du collège : photos, vidéos, PDF (une diapo par page), menu de la cantine, flash info, météo de Lisses, coin culture (heure du monde, vocabulaire anglais/espagnol/allemand), anniversaires des élèves, alertes météo, Ligue 1, prochains bus et compte à rebours des vacances.

- **Régie** : ouvrir la page, ajouter les médias, tout se règle dans **⚙ Réglages** (onglets Diaporama, Écran, Horaires, Cantine, Flash info, Anniversaires).
- **Diffusion** : bouton **📺 Lancer la diffusion** (ou touche `T`). Pour un PC branché à la TV, activer « Lancer la lecture à l'ouverture » et « Ouvrir directement en mode diffusion », ou ouvrir `vitrine.html?tv`.
- Les médias et réglages sont stockés dans le navigateur. **Réglages › Diaporama › Exporter** permet de recopier réglages, menus et flash infos sur un autre poste.
- **Diapos automatiques** (Réglages › Diaporama) : menu du jour, météo détaillée, Ligue 1, anniversaires du jour, compte à rebours, prochains bus. Elles se mettent à jour seules et sont sautées quand elles n'ont rien à montrer.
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
- **Réglages › Diaporama › État des services** affiche un voyant par service et un bouton « Tester maintenant » pour vérifier depuis le réseau du collège.

### Tâches GitHub automatiques

Elles tournent depuis la branche `main` (onglet **Actions** du dépôt, bouton « Run workflow » pour un lancement immédiat) :

| Tâche | Fréquence | Produit |
|---|---|---|
| `vitrine-donnees.yml` | toutes les 30 min | `data/vitrine.json` : vigilance Météo-France de l'Essonne + vacances zone C |
| `vitrine-bus.yml` | 2 fois par jour | `data/bus.json` sur la branche `donnees-bus` : horaires prévus des bus autour du collège |
