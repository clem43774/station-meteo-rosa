# Écran mural maison (iPad 3)

Tableau de bord tactile pour un vieil iPad accroché au mur : heure, météo de
Corbeil-Essonnes, lumières, radiateurs, aspirateur Ecovacs et Xiaomi Box.

![Aperçu](apercu.png)

La page est écrite en JavaScript « à l'ancienne » (ES5) pour fonctionner sur
**Safari iOS 9** (la dernière version disponible sur l'iPad 3).

## Essayer tout de suite (mode démo)

Tant qu'aucun jeton n'est renseigné dans `config.js`, l'écran fonctionne en
**mode démo** avec des appareils fictifs. Ouvrez `index.html` dans un navigateur
pour jouer avec.

## Pourquoi il faut un boîtier Home Assistant

Alexa ne permet pas à une application maison de piloter les appareils. Il faut
donc un petit boîtier allumé en permanence, **Home Assistant**, qui parle
directement aux appareils. L'iPad, lui, ne fait qu'afficher la page.

Sans Raspberry Pi, le plus simple est le **Home Assistant Green** (environ 110 à
130 €, vendu prêt à brancher). Un vieux PC portable qui reste allumé peut aussi
faire l'affaire.

## Installation pas à pas

1. **Brancher le boîtier** sur la box internet (câble réseau) et sur le secteur.
2. Sur un téléphone ou un ordinateur, ouvrir `http://homeassistant.local:8123`
   et créer le compte. Indiquer Corbeil-Essonnes comme adresse.
3. **Ajouter les appareils** dans *Paramètres > Appareils et services > Ajouter
   une intégration* :
   - **Ecovacs** : identifiants du compte de l'appli Ecovacs.
   - **Android TV Remote** : pour la Xiaomi Box (souvent détectée toute seule ;
     un code s'affiche sur la télé).
   - **Radiateurs CIARRA** (CBHTD10A-W) : ils fonctionnent avec **Smart Life /
     Tuya**. Voir la section « Radiateurs CIARRA » ci-dessous.
   - **Lampes** : l'intégration dépend de la marque. Si elles sont aussi dans
     Smart Life, elles arrivent en même temps que les radiateurs.
4. **Créer un jeton** : cliquer sur votre nom en bas à gauche, onglet
   *Sécurité*, *Jetons d'accès longue durée*, *Créer un jeton*. Le copier.
5. **Copier ce dossier dans Home Assistant** : installer l'extension *File
   editor* ou *Samba share*, puis copier tout le dossier `ecran-maison` dans
   `/config/www/ecran/`.
6. Dans `/config/www/ecran/config.js`, coller le jeton entre les guillemets de
   `token: ""`. Redémarrer Home Assistant la première fois que le dossier `www`
   est créé.

## Radiateurs CIARRA (Smart Life / Tuya)

1. Les radiateurs doivent être ajoutés dans l'appli **Smart Life** (ou Tuya
   Smart). S'ils sont seulement dans une autre appli, les réinstaller dans
   Smart Life en suivant la notice d'appairage Wi-Fi du radiateur.
2. Dans Smart Life : *Moi* > roue crantée *Paramètres* > *Compte et sécurité* >
   **Code utilisateur**. Le noter.
3. Dans Home Assistant : *Ajouter une intégration* > **Tuya**, saisir ce code
   utilisateur, puis scanner le QR code affiché avec l'appli Smart Life
   (icône de scan en haut à droite de l'accueil).
4. Les radiateurs apparaissent comme des thermostats (`climate.…`) et l'écran
   mural les affiche tout seul, avec la température de la pièce et la consigne.

Alexa continue de fonctionner comme avant : rien ne change de son côté.

## Sur l'iPad

1. Dans Safari, ouvrir `http://ADRESSE-IP-DU-BOITIER:8123/local/ecran/index.html`
   (l'adresse IP est visible dans *Paramètres > Système > Réseau* de Home
   Assistant).
2. Bouton *Partager* > **Ajouter à l'écran d'accueil**, puis ouvrir l'icône
   « Maison » : la page s'affiche en plein écran.
3. *Réglages > Luminosité et affichage > Verrouillage automatique* : **Jamais**.
4. *Réglages > Général > Accessibilité > Accès guidé* : l'activer, puis
   triple-cliquer sur le bouton principal dans la page pour bloquer l'iPad
   dessus.
5. Batterie : un iPad branché en permanence peut voir sa batterie gonfler.
   Idéalement, utiliser une prise programmable qui ne le charge que quelques
   heures par jour.

## Personnaliser

Tout se règle dans `config.js` : renommer un appareil (`noms`), en cacher
(`masquer`), choisir la liste exacte des lampes ou radiateurs, les applications
de la Xiaomi Box, le délai de l'écran de veille.

Après une modification, recharger la page sur l'iPad (Safari garde parfois
l'ancienne version en mémoire : fermer puis rouvrir l'icône).

## Sécurité

Les fichiers de `/config/www/` sont lisibles sans mot de passe par tout
appareil connecté au Wi-Fi de la maison, jeton compris. C'est acceptable à la
maison, mais **n'ouvrez pas Home Assistant sur internet** avec ce réglage.

Variante plus discrète : laisser `token: ""` et ouvrir une seule fois sur
l'iPad `…/index.html?token=VOTRE_JETON`. Le jeton est alors mémorisé
uniquement dans l'iPad.
