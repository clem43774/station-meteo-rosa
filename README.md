# station-meteo-rosa

## Vitrine TV (`vitrine.html`)

Page unique, sans installation, qui diffuse en boucle sur la TV du collège : photos, vidéos, PDF (une diapo par page), menu de la cantine, flash info, météo de Lisses, coin culture (heure du monde, vocabulaire anglais/espagnol/allemand), anniversaires des élèves, alertes météo et Ligue 1.

- **Régie** : ouvrir la page, ajouter les médias, tout se règle dans **⚙ Réglages** (onglets Diaporama, Écran, Cantine, Flash info, Anniversaires).
- **Diffusion** : bouton **📺 Lancer la diffusion** (ou touche `T`). Pour un PC branché à la TV, activer « Lancer la lecture à l'ouverture » et « Ouvrir directement en mode diffusion », ou ouvrir `vitrine.html?tv`.
- Les médias et réglages sont stockés dans le navigateur. **Réglages › Diaporama › Exporter** permet de recopier réglages, menus et flash infos sur un autre poste.
- **Diapos automatiques** (Réglages › Diaporama) : menu du jour, météo détaillée, Ligue 1, anniversaires du jour. Elles se mettent à jour seules et sont sautées quand elles n'ont rien à montrer.
- **Anniversaires** : saisie élève par élève ou import d'une liste (copier-coller depuis un tableur ou fichier CSV : `nom ; classe ; jj/mm/aaaa`). Encadré « Joyeux anniversaire » à l'écran ; les anniversaires du week-end sont fêtés le vendredi (ou le lundi, au choix).
- **Services en ligne, sans clé ni inscription** :
  - météo : [Open-Meteo](https://open-meteo.com) (actuel, heure par heure, 5 jours) — rafraîchie toutes les 15 min, gardée en mémoire si internet coupe ;
  - Ligue 1 : données publiques ESPN (classement, journée en cours, prochaine journée, scores en direct rafraîchis chaque minute pendant les matchs) ;
  - vigilance : data.iledefrance.fr (Météo-France), complétée par des alertes calculées d'après les prévisions (rafales ≥ 80 km/h, chaleur ≥ 35 °C, froid ≤ −7 °C, neige, verglas, orages, pluie ≥ 30 mm).
  - **Réglages › Diaporama › État des services** affiche un voyant par service et un bouton « Tester maintenant » pour vérifier depuis le réseau du collège.
