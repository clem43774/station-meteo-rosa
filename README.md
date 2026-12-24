# station-meteo-rosa

## Vitrine TV (`vitrine.html`)

Page unique, sans installation, qui diffuse en boucle sur la TV du collège Rosa Luxemburg (Lisses) : photos, vidéos, PDF (une diapo par page), menu de la cantine, flash info, météo de Lisses, coin culture (heure du monde, vocabulaire anglais/espagnol/allemand), anniversaires des élèves, alertes météo, Ligue 1, prochains bus et compte à rebours des vacances.

- **Régie** : ouvrir la page, ajouter les médias, tout se règle dans **⚙ Réglages** (onglets Diaporama, Cantine, Flash info, Anniversaires, Tableur, Écran, Horaires, Suivi, Système). En haut du panneau, **« Essentiel »** ne garde que ce qui sert tous les jours (urgence, diapos, cantine, messages, anniversaires, tableur) et **« Tout »** montre tous les réglages ; le choix est gardé sur l'ordinateur. Au tout premier lancement, un **assistant** pose quelques questions (ordinateur de la TV ou non, diapos automatiques, tableur, heures de diffusion, code) ; il se relance depuis Réglages › Système › « Assistant de configuration ».
- **🚨 Message d'urgence** (Réglages › Diaporama, en haut) : exercice, mise à l'abri, évacuation, information importante ou message libre, en plein écran rouge devant tout le reste. Il rallume l'écran en veille, met le diaporama en pause (reprise automatique à la fin), peut émettre un bip et s'arrête à la main ou après 15 min à 2 h. Depuis n'importe quel poste : remplir une ligne de l'onglet « Urgence » du tableur partagé, relu **chaque minute** par la TV (toutes les 2 min en veille) ; effacer la ligne pour l'arrêter. Sinon il s'arrête seul à l'heure de la colonne « Jusqu'à » (une heure seule vaut pour le jour où la ligne a été écrite) ou, sans heure de fin, au bout de 12 h : une ligne oubliée ne revient pas le lendemain. Le bip suppose que le navigateur autorise le son sans clic (mode kiosque ci-dessous avec `--autoplay-policy=no-user-gesture-required`).
- **Diffusion** : bouton **📺 Lancer la diffusion** (ou touche `T`). Pour un PC branché à la TV, activer « Lancer la lecture à l'ouverture » et « Ouvrir directement en mode diffusion », ou ouvrir `vitrine.html?tv`.
- Les médias et réglages sont stockés dans le navigateur. **Réglages › Système › Sauvegarde complète** les met tous dans un seul fichier `.rosatv` (diapos, photos, vidéos, affiches, réglages, menus, flash infos, anniversaires) ; **Restaurer…** remet tout en place sur le même poste ou sur un autre (« Réglages seuls » donne un petit fichier `.json` sans les médias). La page rappelle la date de la dernière sauvegarde complète.
- **Code de verrouillage** (Réglages › Système) : un code de 4 à 8 chiffres à taper pour quitter la diffusion, mettre en pause, changer de diapo ou utiliser la régie. Lancer la diffusion reste possible sans code. La régie se reverrouille au lancement de la diffusion et après 15 minutes sans utilisation (2 minutes en diffusion) ; 5 erreurs bloquent la saisie une minute. Le code n'est gardé que sur l'ordinateur (empreinte, pas le code lui-même) et n'entre pas dans les sauvegardes.
- **Affiches** : bouton **🎨 Créer une affiche** (titre, texte, ligne du bas, pictogramme, image facultative, 7 jeux de couleurs, 3 dispositions). Le texte s'ajuste tout seul à la taille de l'écran. ✎ sur la vignette pour la durée, les dates et les créneaux.
- **Diapos automatiques** (Réglages › Diaporama, rangées en cinq familles) : menu du jour, météo détaillée, Ligue 1, anniversaires du jour, compte à rebours, prochains bus, agenda du collège, affiches du tableur, galerie photos, **vie scolaire** (absences, cours déplacés, changements de salle du jour, et du lendemain à partir de midi), **tableau des scores** (un classement animé par concours : défis entre classes, UNSS…). Elles se mettent à jour seules et sont sautées quand elles n'ont rien à montrer.
- **Anniversaires** : saisie élève par élève ou import d'une liste (copier-coller depuis un tableur ou fichier CSV : `nom ; classe ; jj/mm/aaaa`). Encadré « Joyeux anniversaire » à l'écran ; les anniversaires du week-end sont fêtés le vendredi (ou le lundi, au choix).
- **Classes du collège** (Réglages › Anniversaires, mode « Tout ») : 6eme1 à 6eme4, 5eme1 à 5eme4, 4eme1 à 4eme4 et 3eme1 à 3eme5, modifiables. Dans les anniversaires, la vie scolaire et les scores, « 6e1 », « 6ème 1 » ou « 61 » s'affichent « 6eme1 » ; le contrôle du tableur signale une classe absente de la liste.
- **Services en ligne, sans clé ni inscription** :
  - météo : [Open-Meteo](https://open-meteo.com) (actuel, heure par heure, 5 jours) — rafraîchie toutes les 15 min, gardée en mémoire si internet coupe ;
  - Ligue 1 : données publiques ESPN (classement, journée en cours, prochaine journée, scores en direct rafraîchis chaque minute pendant les matchs) ;
  - vigilance Météo-France de l'Essonne : publiée toutes les 30 min dans `data/vitrine.json` par la tâche GitHub `vitrine-donnees.yml` (source : flux public MeteoAlarm, illisible directement par une page web), complétée par des alertes calculées d'après les prévisions (rafales ≥ 80 km/h, chaleur ≥ 35 °C, froid ≤ −7 °C, neige, verglas, orages, pluie ≥ 30 mm) ;
  - vacances scolaires zone C (académie de Versailles) : data.education.gouv.fr, avec `data/vitrine.json` en secours ;
  - bus : arrêts et lignes en open data Île-de-France Mobilités ; **horaires prévus sans clé**, extraits chaque jour de l'offre horaires GTFS d'IDFM par la tâche GitHub `vitrine-bus.yml` (arrêts à moins de 3 km du collège, fichier `data/bus.json` publié sur la branche `donnees-bus`) ; temps réel en option avec une clé gratuite PRIM (compte sur prim.iledefrance-mobilites.fr), à coller dans Réglages › Diaporama › Prochains bus.
- **Horaires** :
  - veille automatique en mode diffusion (écran noir hors des heures de cours, le week-end, pendant les vacances et les jours fériés ; une touche ou la souris rallume 10 min) ;
  - créneaux horaires (accueil, récrés, midi…) : chaque diapo peut être réservée à certains créneaux, et un créneau « exclusif » ne montre que ses diapos ; les créneaux des récrés et de midi suivent les sonneries (réglable créneau par créneau).
- **Menu enrichi** : pictogrammes automatiques (🌱 végétarien, 🍃 bio, 👩‍🍳 fait maison, 🚜 produit local, label rouge, pêche durable) quand ces mots figurent dans un plat ou dans la colonne « Pictos » du tableur (où l'on note aussi « porc » / « sans porc »), et ligne « ⚠️ Allergènes » d'après la colonne « Allergènes ».
- **Messages automatiques du bandeau** (Réglages › Flash info) : conseils météo de la journée de cours (☔ pluie probable et à quelle heure, 🧣 froid du matin, 💧 chaleur, 🧢 UV, 💨 vent fort, ❄️ neige) et vie scolaire du jour ; chacun se désactive.
- **Décor des fêtes** (Réglages › Écran) : petites animations discrètes selon la date (Noël, nouvel an, Chandeleur, carnaval, printemps, Pâques, fête de la musique, vacances d'été, rentrée, Halloween), avec un mot dans le bandeau ; « Désactivé » ou essai de chaque thème.
- **Suivi** (Réglages › Suivi) : **planning de diffusion** (choisir un jour et une heure pour voir quelles diapos passeront, en tenant compte des dates, créneaux, veille et contenus du tableur), **statistiques** (passages et temps d'antenne de chaque diapo sur 1, 7 ou 30 jours, export CSV pour un tableur) et **journal des incidents** (ouvertures et relances de la page, coupures internet, services en panne puis rétablis, diapos bloquées, veille, messages d'urgence). Comptés en mode diffusion, sur l'ordinateur de la TV.
- **Comptes à rebours** (Réglages › Flash info) : jours de cours avant les vacances et événements saisis (brevet…), dans le bandeau et en diapo.
- **Tableur partagé** (Réglages › Tableur) : un Google Sheets rempli à plusieurs, relu par la TV toutes les 10 minutes. Modèle : [`modele-tableur-vitrine.xlsx`](modele-tableur-vitrine.xlsx) (l'ouvrir dans Google Drive puis « Fichier › Enregistrer au format Google Sheets »), à partager « Tous les utilisateurs disposant du lien » en lecture. Onglets reconnus :

  | Onglet | Colonnes (obligatoires en gras) |
  |---|---|
  | Flash info | **Message**, Du, Au |
  | Menus | **Date**, Entrée, **Plat**, Accompagnement, Fromage, Dessert, Pictos, Allergènes |
  | Anniversaires | Prénom, **Nom**, Classe, **Date de naissance** |
  | Agenda | **Date**, Heure, Fin, **Événement**, Lieu |
  | Affiches | **Titre**, Texte, Ligne du bas, Pictogramme, Couleur, Image, Disposition, Du, Au |
  | Galerie | **Image**, Légende, Du, Au |
  | Vie scolaire | **Date**, Heure, Classe, **Information**, Salle |
  | Scores | Concours, **Équipe**, **Points**, Détail |
  | Clubs | **Jour** (mardi, lundi et jeudi, tous les jours…), **Club**, Heure, Salle, Détail, Du, Au |
  | CDI | Rubrique (livre de la semaine, nouveauté, coup de cœur), **Titre**, **Auteur**, Avis, Proposé par, Image, Du, Au |
  | Sonneries | Jour (vide = tous les jours, ou « mercredi »), **Cours**, **Début**, **Fin** — vide dans le modèle : la TV garde alors les horaires de la page |
  | Formulaire | **Horodateur**, Type, **Message**, Titre, Jour, Jusqu'au, Code, Validé — rempli par le formulaire Google, à ne pas créer soi-même |
  | Urgence | **Message d'urgence**, Titre, Type (exercice, abri, évacuation, info), Jusqu'à (heure de fin ; sans heure, arrêt au bout de 12 h) — à laisser vide en temps normal |

  Les données saisies dans la page restent affichées en plus ; un menu du tableur passe avant celui saisi dans la page pour le même jour.
- **Affiches du tableur** : chaque ligne de l'onglet « Affiches » devient une affiche, mise en page comme celles du bouton 🎨 (couleur : rose, bleu, vert, jaune, ardoise, blanc ou nuit ; disposition de l'image : droite, haut ou fond ; Du / Au pour la période d'affichage). La diapo « Affiches du tableur » les montre l'une après l'autre (12 s chacune, réglable avec ✎).
- **Galerie photos** : une photo par ligne de l'onglet « Galerie » (ou plusieurs liens dans la même case), en plein écran avec sa légende. La diapo en montre 8 par passage (réglable) et reprend la suite au passage suivant. Une image introuvable est sautée.
- **Liens d'images acceptés** (affiches et galerie) : lien de partage Google Drive (fichier partagé « Tous les utilisateurs disposant du lien »), lien de partage Dropbox, fichier d'un dépôt GitHub, ou adresse directe d'une image (.jpg, .png…). Les photos ne sont pas copiées : la TV les télécharge à chaque passage (pensez à des photos de taille raisonnable).

  ⚠️ **Vie scolaire** : le tableur et la TV sont visibles de tous ; préférez « Pas de cours de mathématiques » à « M. X absent ».

  ⚠️ **Droit à l'image** : ne publiez que des photos d'élèves dont les familles ont donné leur accord (autorisation de diffusion), et aucun document confidentiel : toute personne qui a le lien du tableur ou d'une photo peut la voir.
- **Agenda** : diapo « Agenda du collège » (7, 14 ou 31 jours) et événements du jour dans le flash info. Sources : l'onglet « Agenda » du tableur et, en option, un calendrier iCal (voir plus bas).
- **🩺 Tester cette TV** (Réglages › Système) : à lancer sur l'ordinateur de la TV, avec le réseau du collège. La page interroge chaque site dont elle a besoin, affiche en vert ou en rouge ce qui passe, repère les pages de filtrage, vérifie l'ordinateur (heure, stockage, écran, plein écran, navigateur) et prépare un **texte à envoyer à l'informaticien** avec la liste exacte des sites à autoriser.
- **Contrôle du tableur** (Réglages › Tableur, et pastille « ⚠ Tableur » en haut de la régie) : à chaque lecture, la page liste les lignes à corriger avec leur numéro et la raison : date ou heure mal écrite, « Du » après « Au », colonne obligatoire absente, titre de colonne inconnu, nombre attendu, lien d'image incorrect… « Vérifier les images » charge chaque image pour trouver celles qui ne sont pas partagées, et « Copier la liste » permet de l'envoyer à un collègue. Le numéro de ligne est celui que renvoie Google : le contenu de la ligne est aussi affiché pour la retrouver sans erreur.
- **Sonneries** (Réglages › Horaires) : le bandeau affiche le cours en cours et le temps restant avant la récré, le repas ou la fin des cours. Les horaires du collège (M1 à 8h00, fin de S3 à 16h28) sont déjà inscrits et se modifient à cet endroit, une ligne par cours (« M1 ; 8h00 ; 8h53 »), ou dans l'onglet « Sonneries » du tableur, qui passe avant ; un bouton remet ceux d'origine. Les pauses se devinent d'après les trous entre deux cours ; le mercredi garde les cours du matin, sauf horaire à part. Rien ne s'affiche si la liste est vide, ni le week-end, les jours fériés et pendant les vacances.
- **Semaine A ou B** (Réglages › Horaires) : la lettre s'affiche à côté de la date, les jours de cours. Référence inscrite : la semaine du 4 janvier 2027 est une semaine A. La page alterne ensuite de semaine de cours en semaine de cours (les vacances ne comptent pas) et montre les huit semaines suivantes pour vérifier. Un clic sur A ou B corrige la lettre. À la rentrée de septembre, rien ne s'affiche tant que la lettre n'est pas redonnée.
- **📱 Envoyer depuis un téléphone** (Réglages › Tableur) : un formulaire Google relié au tableur permet d'envoyer un message dans le bandeau, une affiche, une information de vie scolaire ou un événement d'agenda. **Chaque envoi attend votre accord** : case « Validé » de sa ligne dans le tableur (ou « oui » ; « non » le refuse), ou boutons « Afficher » et « Refuser » de la régie, signalés par la pastille « 📱 envois à valider » (la réponse donnée dans la régie ne vaut que sur cet ordinateur). Le script ajoute la colonne et la case, et prévient par e-mail à chaque envoi. L'option « Demander mon accord » se désactive. La TV relit ces envois toutes les 2 minutes environ. Le script à coller dans Apps Script (`source/ressources/formulaire.gs`, bouton « Copier le script ») crée le formulaire et l'onglet « Formulaire » ; on peut aussi le créer à la main. Sans date de fin, un message disparaît à la fin de la journée de cours (envoyé après les cours : à la fin du prochain jour de cours). **Choisissez un code** : les envois sans ce code sont ignorés. Le code reste visible dans le tableur pour ceux qui en ont le lien. Le message d'urgence ne passe pas par le formulaire.
- **Mode léger** (Réglages › Écran › Fluidité) : pour un ordinateur ancien. Pas de fondus, de zooms, de flous ni de décors ; les messages du bandeau s'affichent l'un après l'autre. En automatique, il s'active pour 30 jours si trois mesures de suite, pendant la diffusion, donnent moins de 20 images par seconde. « Tester cette TV » indique aussi la fluidité.
- **Réglages › Système › État des services** affiche un voyant par service et un bouton « Tester maintenant » pour vérifier depuis le réseau du collège.

- **Quiz du jour** (diapo automatique) : 3 questions par jour d'école tirées d'une réserve de 134 (dont trois sur Rosa Luxemburg), la réponse apparaît avant la fin de la diapo. Vos propres questions s'ajoutent dans Réglages › Diaporama (« Question ; bonne réponse ; mauvaise ; mauvaise »). Fonctionne sans internet.
- **Coin brevet** (diapo automatique, pour les 3e) : une question de révision par jour d'école (réserve de 110 questions, `source/ressources/brevet.json`), la réponse apparaît à la moitié de la diapo, avec les dates à retenir et leur compte à rebours : écrits du brevet 2027 (24, 25 et 28 juin), dates saisies dans Réglages › Diaporama (« Date ; Intitulé ; Date de fin ») et événements de l'agenda qui parlent de brevet, de stage, de vœux ou d'orientation. Les professeurs peuvent ajouter leurs questions (« Matière ; Question ; Réponse ; À retenir »). Chaque année, mettre à jour les dates des écrits (constante `DNB` de `source/page.html`).
- **Ça s'est passé aujourd'hui** (diapo automatique) : un ou deux événements à la date du jour (`source/ressources/ephemerides.json`, surtout de septembre à début juillet ; un jour sans événement est sauté).
- **Femme ou homme de la semaine** (diapo automatique) : 42 personnalités, une par semaine à partir du 4 janvier 2027, en commençant par Rosa Luxemburg (`source/ressources/personnalites.json`, dans l'ordre d'affichage).
- **Métier de la semaine** (diapo automatique, pour l'orientation) : 40 métiers, du CAP au doctorat, un par semaine à partir du 4 janvier 2027, avec les études à suivre (`source/ressources/metiers.json`, dans l'ordre d'affichage). Les études ont été vérifiées en décembre 2026, surtout sur le site de l'Onisep : à relire chaque année, car les diplômes et les concours changent.
- **Clubs du midi** (diapo automatique) : les clubs du jour, puis à partir de 14 h ceux du prochain jour de cours. Saisie dans Réglages › Diaporama (« Jour ; Club ; Heure ; Salle ; Détail ») ou dans l'onglet « Clubs » du tableur.
- **Coin CDI** (diapo automatique) : une page par livre, saisie dans Réglages › Diaporama (« Rubrique ; Titre ; Auteur ; Avis ; Proposé par ») ou dans l'onglet « CDI » du tableur, qui accepte aussi une image de couverture et des dates.
- **Coller les menus du mois** (Réglages › Cantine) : le menu copié depuis un tableur, Word, un mail ou un PDF est rangé par jour, avec un aperçu avant l'enregistrement. Le texte d'un PDF en colonnes se mélange souvent : la page le signale.
- **Modèles d'affiches** : dix modèles (réunion, sortie, portes ouvertes, objets trouvés, club…) en haut de « Créer une affiche » ; il reste à compléter les parties entre crochets.
- **Mode d'emploi illustré** : [`mode-emploi-vitrine.pdf`](mode-emploi-vitrine.pdf), 8 pages avec captures pour qu'un collègue prenne le relais. Textes dans `source/mode-emploi.html` ; `node scripts/mode-emploi.js` refait les captures (données inventées) et le PDF.
- **Fiche pour les collègues** : [`fiche-vitrine.pdf`](fiche-vitrine.pdf), une page à imprimer (affiche, menu, message d'urgence). Source : `source/fiche-vitrine.html`, qui contient la commande pour refaire le PDF.
- **Menus de la semaine** (diapo automatique) : le jour même est mis en avant ; la semaine suivante s'affiche dès le vendredi 14 h.
- **Gros caractères** (Réglages › Écran › Lecture de loin) : agrandit le bandeau, les encadrés et les petits textes des diapos.
- **Réseau filtré** : si un site (météo, Ligue 1, vigilance, bus…) est bloqué au collège, la page lit la copie publiée à côté d'elle par la tâche `vitrine-site.yml` ; il suffit alors d'autoriser `clem43774.github.io`. **Le direct passe toujours en premier** (scores chaque minute pendant les matchs, météo toutes les 15 min) : pour l'avoir, autoriser aussi `site.api.espn.com` et `api.open-meteo.com`. La copie, simple secours, date de 30 minutes à une heure en journée ; l'heure du relevé est affichée. Le tableur et ses images ne passent pas par ce relais (les données des élèves deviendraient publiques) : autoriser `docs.google.com`, `drive.google.com` et `lh3.googleusercontent.com`, ou saisir dans la page.
- **Sans internet** : le lecteur de PDF et la police sont intégrés à la page. Ouverte depuis une adresse web (GitHub Pages), la page garde une copie d'elle-même (`sw.js`) et s'ouvre donc même si la connexion est coupée au démarrage ; photos, vidéos, affiches et réglages sont déjà sur l'ordinateur. En ligne, la version publiée passe toujours en premier.
- **Pastille « ⚠ … en panne »** en haut de la régie quand un service ne répond plus depuis 5 minutes ; un clic ouvre l'état des services.

### Tâches GitHub automatiques

Elles tournent depuis la branche `main` (onglet **Actions** du dépôt, bouton « Run workflow » pour un lancement immédiat) :

| Tâche | Fréquence | Produit |
|---|---|---|
| `vitrine-donnees.yml` | toutes les 30 min | `data/vitrine.json` : vigilance Météo-France de l'Essonne + vacances zone C + agenda iCal (si le secret `AGENDA_ICAL` existe) |
| `vitrine-bus.yml` | 2 fois par jour | `data/bus.json` sur la branche `donnees-bus` : horaires prévus des bus autour du collège |
| `vitrine-site.yml` | toutes les 30 min en journée (semaine), et à chaque modification de `main` | le site GitHub Pages : la page et une copie de la météo, de la Ligue 1, de la vigilance et des bus |
| `vitrine-surveillance.yml` | 1 fois par jour | rien : elle échoue (et GitHub envoie un e-mail) si la vigilance, les vacances ou les bus n'ont pas pu être mis à jour depuis 48 h |

### Agenda iCal (facultatif)

Pour reprendre un Google Agenda ou le calendrier de l'ENT : copiez son adresse au format iCal (Google Agenda : Paramètres de l'agenda › « Adresse publique au format iCal » ou « Adresse secrète au format iCal »), puis dans le dépôt GitHub : **Settings › Secrets and variables › Actions › New repository secret**, nom `AGENDA_ICAL`, valeur = l'adresse. La tâche `vitrine-donnees.yml` recopie alors les événements des 60 prochains jours (titre, heure, lieu) dans `data/vitrine.json`.

⚠️ Le dépôt est public : ces événements deviennent lisibles par tous. N'utilisez qu'un calendrier dont le contenu peut être public (sorties, réunions de parents, examens…), jamais de nom d'élève.

### Mises à jour automatiques et relance de secours

- La page porte un numéro de version. Si la TV ouvre la page **depuis une adresse web**, chaque nouvelle version publiée s'installe toute seule (rechargement à un moment calme : veille, écran d'attente ou passage à la diapo suivante, jamais quand quelqu'un se sert de la régie). Le plus simple : activer GitHub Pages (**Settings › Pages › Source : « GitHub Actions »**, à faire une fois) et ouvrir `https://clem43774.github.io/station-meteo-rosa/vitrine.html?tv` sur la TV. Les médias et réglages, rangés dans le navigateur, sont liés à l'adresse : il faut les recopier une fois (Réglages › Système › Sauvegarde complète, puis Restaurer… à la nouvelle adresse) si l'adresse change.
- Si la page est un **fichier** sur l'ordinateur, elle ne peut pas se remplacer seule : Réglages › Système affiche alors « Nouvelle version disponible » avec un lien de téléchargement.
- Relance de secours : une diapo qui ne passe plus est sautée ; après 3 blocages en 30 minutes, ou si la mémoire du navigateur sature, la page se relance et reprend la diffusion là où elle en était. Option « Relancer la page chaque nuit » (activée par défaut).
- Une page web ne peut pas se relancer si le navigateur entier a planté. Pour une TV, lancez le navigateur en **mode kiosque** : plein écran permanent, que les relances automatiques conservent (le plein écran du bouton « Lancer la diffusion », lui, se perd à chaque rechargement ; les relances non urgentes attendent alors la veille). Raccourci Windows pour Chrome ou Edge :

  ```
  "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --autoplay-policy=no-user-gesture-required "https://clem43774.github.io/station-meteo-rosa/vitrine.html?tv"
  ```

  Placé dans le dossier « Démarrage » de Windows (touches Windows + R, `shell:startup`), il relance aussi la diffusion après une coupure de courant. Alt + F4 pour quitter le mode kiosque.

### Modifier la page

`vitrine.html` est **fabriqué** : ne le modifiez pas directement.

1. Modifier `source/page.html` (HTML, styles et programme ; textes et images de base dans `source/ressources/`).
2. `python3 scripts/construire.py` fabrique `vitrine.html` et change son numéro de version (`--verifier` contrôle que les deux correspondent).
3. `tests/lancer.sh` ouvre la page dans un vrai navigateur et vérifie tout (`tests/lancer.sh 07` : seulement les bus). Résultats détaillés et captures d'écran dans `tests/.sortie/`.

Logiciels intégrés : [pdf.js](https://mozilla.github.io/pdf.js/) (Mozilla, licence Apache 2.0) et la police Archivo Black (licence OFL) ; textes des licences dans `source/ressources/`.

### Code de verrouillage oublié

Le code se trouve seulement dans le navigateur de l'ordinateur de la TV. Pour l'effacer : sur cet ordinateur, ouvrir la page, appuyer sur **F12** (outils de développement), onglet **Console**, taper la ligne suivante puis Entrée, et recharger la page (F5) :

```
localStorage.removeItem('rosaTvLock')
```

La régie redevient libre ; enregistrez un nouveau code dans Réglages › Système. (En mode kiosque, quitter d'abord avec Alt + F4 et ouvrir la page normalement.)
