/*
 * ============================================================
 *  RÉGLAGES DE L'ÉCRAN MURAL
 *  C'est le seul fichier à modifier.
 * ============================================================
 */
var CONFIG = {

  /* --- Connexion à Home Assistant ------------------------------------
   * homeAssistantUrl : laisser "" si la page est ouverte depuis
   *   Home Assistant (http://IP:8123/local/ecran/index.html), ce qui est
   *   la méthode conseillée.
   * token : le « jeton d'accès longue durée » créé dans Home Assistant
   *   (Profil > Sécurité). Tant qu'il est vide, l'écran est en MODE DÉMO
   *   avec des appareils fictifs.
   */
  homeAssistantUrl: "",
  token: "",

  /* --- Météo (Open-Meteo, gratuit, sans compte) ---------------------- */
  ville: "Corbeil-Essonnes",
  latitude: 48.6139,
  longitude: 2.4818,

  /* --- Appareils affichés --------------------------------------------
   * "auto" = l'écran trouve tout seul les appareils dans Home Assistant.
   * Sinon, donner la liste exacte, par exemple :
   *   lumieres: ["light.salon", "light.cuisine", "switch.prise_lampadaire"],
   */
  lumieres: "auto",     // toutes les entités light.*
  radiateurs: "auto",   // toutes les entités climate.*
  aspirateur: "auto",   // la première entité vacuum.*
  tv: "auto",           // le media_player de la Xiaomi Box (Android TV Remote)
  tvTelecommande: "auto", // l'entité remote.* de la box (bouton Accueil)

  /* Applications à lancer sur la Xiaomi Box (nom affiché + nom du paquet Android) */
  applisTV: [
    { nom: "YouTube", id: "com.google.android.youtube.tv" },
    { nom: "Netflix", id: "com.netflix.ninja" },
    { nom: "Prime Video", id: "com.amazon.amazonvideo.livingroom" }
  ],

  /* Renommer un appareil à l'écran : { "light.lampe_1234": "Salon" } */
  noms: {},

  /* Cacher des appareils : ["light.groupe_inutile"] */
  masquer: [],

  /* --- Comportement ---------------------------------------------------- */
  veilleApresMinutes: 3,       // écran de veille (grosse horloge) après inactivité ; 0 = jamais
  rafraichissementSecondes: 5  // fréquence de mise à jour des appareils
};
