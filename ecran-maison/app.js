/*
 * Écran mural maison — tableau de bord Home Assistant pour vieil iPad.
 * Écrit volontairement en JavaScript ES5 (pas de let/const, de fonctions
 * fléchées, de fetch ni de classes) pour fonctionner sur Safari iOS 9.
 */
(function () {
  'use strict';

  var C = window.CONFIG || {};

  /* ================================================================
   *  Outils
   * ================================================================ */
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var JOURS_COURTS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
    'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  function $(id) { return document.getElementById(id); }
  function deux(n) { return n < 10 ? '0' + n : '' + n; }
  function nombre(n) {
    if (n === null || n === undefined || isNaN(n)) { return '–'; }
    return ('' + Math.round(n * 10) / 10).replace('.', ',');
  }
  function echapper(t) {
    return ('' + t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function dans(liste, v) {
    for (var i = 0; i < liste.length; i++) { if (liste[i] === v) { return true; } }
    return false;
  }
  function stockLire(cle) { try { return window.localStorage.getItem(cle); } catch (e) { return null; } }
  function stockEcrire(cle, v) { try { window.localStorage.setItem(cle, v); } catch (e) { /* navigation privée */ } }

  function requete(methode, url, entetes, corps, rappel) {
    var xhr = new XMLHttpRequest();
    xhr.open(methode, url, true);
    xhr.timeout = 15000;
    for (var k in entetes) { if (entetes.hasOwnProperty(k)) { xhr.setRequestHeader(k, entetes[k]); } }
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      var donnees = null;
      try { donnees = JSON.parse(xhr.responseText); } catch (e) { donnees = null; }
      rappel(xhr.status >= 200 && xhr.status < 300 ? null : (xhr.status || 'réseau'), donnees);
    };
    xhr.send(corps ? JSON.stringify(corps) : null);
  }

  /* ================================================================
   *  Icônes (SVG intégrés : les émojis récents n'existent pas sur iOS 9)
   * ================================================================ */
  var SOLEIL = '<circle cx="32" cy="32" r="11" fill="#FFC94D"/>' +
    '<g stroke="#FFC94D" stroke-width="4" stroke-linecap="round">' +
    '<line x1="32" y1="6" x2="32" y2="13"/><line x1="32" y1="51" x2="32" y2="58"/>' +
    '<line x1="6" y1="32" x2="13" y2="32"/><line x1="51" y1="32" x2="58" y2="32"/>' +
    '<line x1="13.6" y1="13.6" x2="18.5" y2="18.5"/><line x1="45.5" y1="45.5" x2="50.4" y2="50.4"/>' +
    '<line x1="13.6" y1="50.4" x2="18.5" y2="45.5"/><line x1="45.5" y1="18.5" x2="50.4" y2="13.6"/></g>';
  var LUNE = '<path d="M40 10a22 22 0 1 0 14 34A18 18 0 0 1 40 10z" fill="#C9D3F2"/>';
  function nuage(dy, couleur) {
    return '<path transform="translate(0,' + dy + ')" fill="' + couleur + '" ' +
      'd="M19 50h28a10 10 0 0 0 1.5-19.9A14 14 0 0 0 21.3 27 11.5 11.5 0 0 0 19 50z"/>';
  }
  function svg(contenu) {
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' + contenu + '</svg>';
  }

  /* Codes météo WMO -> [libellé, type d'icône] */
  function decrireMeteo(code) {
    if (code === 0) { return ['Ensoleillé', 'clair']; }
    if (code === 1) { return ['Plutôt ensoleillé', 'clair']; }
    if (code === 2) { return ['Éclaircies', 'eclaircies']; }
    if (code === 3) { return ['Couvert', 'nuageux']; }
    if (code === 45 || code === 48) { return ['Brouillard', 'brouillard']; }
    if (code >= 51 && code <= 57) { return ['Bruine', 'pluie']; }
    if (code >= 61 && code <= 67) { return ['Pluie', 'pluie']; }
    if (code >= 71 && code <= 77) { return ['Neige', 'neige']; }
    if (code >= 80 && code <= 82) { return ['Averses', 'pluie']; }
    if (code === 85 || code === 86) { return ['Averses de neige', 'neige']; }
    if (code >= 95) { return ['Orages', 'orage']; }
    return ['—', 'nuageux'];
  }

  function iconeMeteo(type, jour) {
    var astre = jour === false ? LUNE : SOLEIL;
    switch (type) {
      case 'clair': return svg(astre);
      case 'eclaircies':
        return svg('<g transform="translate(-8,-8) scale(.8)">' + astre + '</g>' + nuage(4, '#D5DBE6'));
      case 'nuageux': return svg(nuage(0, '#BCC4D3'));
      case 'brouillard':
        return svg('<g stroke="#AEB6C4" stroke-width="5" stroke-linecap="round">' +
          '<line x1="10" y1="22" x2="54" y2="22"/><line x1="16" y1="33" x2="48" y2="33"/>' +
          '<line x1="10" y1="44" x2="54" y2="44"/></g>');
      case 'pluie':
        return svg(nuage(-8, '#AEB6C4') + '<g stroke="#5AA9FF" stroke-width="4" stroke-linecap="round">' +
          '<line x1="22" y1="49" x2="19" y2="57"/><line x1="32" y1="49" x2="29" y2="57"/>' +
          '<line x1="42" y1="49" x2="39" y2="57"/></g>');
      case 'neige':
        return svg(nuage(-8, '#C4CBD8') + '<g fill="#FFFFFF">' +
          '<circle cx="21" cy="52" r="3"/><circle cx="32" cy="56" r="3"/><circle cx="43" cy="52" r="3"/></g>');
      case 'orage':
        return svg(nuage(-8, '#8E97A8') + '<polygon points="34,40 24,54 31,54 27,63 40,48 33,48 37,40" fill="#FFC94D"/>');
    }
    return svg(nuage(0, '#BCC4D3'));
  }

  var ICONES = {
    lampe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>',
    aspirateur: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2"/><path d="M7 6.5h10"/></svg>',
    tv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16.5v4"/></svg>',
    alim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">' +
      '<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>'
  };

  /* ================================================================
   *  Horloge + écran de veille
   * ================================================================ */
  var demarrage = new Date().getTime();
  var derniereActivite = new Date().getTime();

  function majHorloge() {
    var d = new Date();
    var h = deux(d.getHours()) + ':' + deux(d.getMinutes());
    var texteDate = JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
    $('heure').innerHTML = h;
    $('date').innerHTML = texteDate;
    $('veille-heure').innerHTML = h;
    $('veille-date').innerHTML = texteDate;

    // Écran de veille après inactivité
    var minutes = C.veilleApresMinutes || 0;
    if (minutes > 0 && d.getTime() - derniereActivite > minutes * 60000) {
      $('veille').className = '';
    }
    // Rechargement de sécurité chaque nuit à 3 h (le vieux Safari fuit en mémoire)
    if (d.getHours() === 3 && d.getMinutes() === 0 && d.getTime() - demarrage > 3600000) {
      window.location.reload();
    }
  }

  function activite() { derniereActivite = new Date().getTime(); }

  /* ================================================================
   *  Météo (Open-Meteo)
   * ================================================================ */
  var meteoActuelle = null;

  function chargerMeteo() {
    // iOS 9 ne reconnaît plus certains certificats HTTPS récents :
    // on passe en http quand la page elle-même est en http.
    var proto = window.location.protocol === 'https:' ? 'https:' : 'http:';
    var url = proto + '//api.open-meteo.com/v1/forecast?latitude=' + C.latitude +
      '&longitude=' + C.longitude +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
      '&timezone=Europe%2FParis&forecast_days=5';
    requete('GET', url, {}, null, function (err, d) {
      if (err || !d || !d.current) {
        if (!meteoActuelle) { $('meteo').innerHTML = '<div class="meteo-chargement">Météo indisponible</div>'; }
        return;
      }
      afficherMeteo(d);
    });
  }

  function afficherMeteo(d) {
    var c = d.current;
    var desc = decrireMeteo(c.weather_code);
    var jour = c.is_day !== 0;
    meteoActuelle = { temp: c.temperature_2m, desc: desc, jour: jour };

    $('meteo').innerHTML =
      '<div class="meteo-ville">' + echapper(C.ville || '') + '</div>' +
      '<div class="meteo-actuelle">' + iconeMeteo(desc[1], jour) +
      '<div class="meteo-temp">' + Math.round(c.temperature_2m) + '°</div></div>' +
      '<div class="meteo-libelle">' + desc[0] + '</div>' +
      '<div class="meteo-details">Ressenti ' + Math.round(c.apparent_temperature) + '° · Humidité ' +
      Math.round(c.relative_humidity_2m) + ' %<br>Vent ' + Math.round(c.wind_speed_10m) + ' km/h</div>';

    var html = '';
    var j = d.daily;
    for (var i = 0; i < j.time.length; i++) {
      var p = j.time[i].split('-');
      var date = new Date(+p[0], +p[1] - 1, +p[2]);
      var nom = i === 0 ? 'auj.' : JOURS_COURTS[date.getDay()];
      var pluie = j.precipitation_probability_max ? j.precipitation_probability_max[i] : null;
      html += '<div class="prev"><span class="prev-jour">' + nom + '</span>' +
        iconeMeteo(decrireMeteo(j.weather_code[i])[1], true) +
        '<span class="prev-pluie">' + (pluie !== null && pluie >= 20 ? pluie + ' %' : '') + '</span>' +
        '<span class="prev-temps">' + Math.round(j.temperature_2m_max[i]) + '°' +
        '<span class="prev-min">' + Math.round(j.temperature_2m_min[i]) + '°</span></span></div>';
    }
    $('previsions').innerHTML = html;
    $('veille-meteo').innerHTML = iconeMeteo(desc[1], jour) + Math.round(c.temperature_2m) + '° · ' + desc[0];
  }

  /* ================================================================
   *  Connexion Home Assistant (ou démo)
   * ================================================================ */
  // Jeton passé une seule fois dans l'adresse (?token=...) : mémorisé sur l'iPad.
  (function () {
    var m = /[?&]token=([^&]+)/.exec(window.location.search);
    if (m) {
      stockEcrire('ha_token', decodeURIComponent(m[1]));
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    }
  })();

  var TOKEN = C.token || stockLire('ha_token') || '';
  var DEMO = !TOKEN;
  var BASE = (C.homeAssistantUrl || '').replace(/\/$/, '');
  var etats = {};          // entity_id -> état Home Assistant
  var consignes = {};      // réglages de température en attente d'envoi
  var minuteurs = {};
  var enErreur = false;

  function ha(methode, chemin, corps, rappel) {
    requete(methode, BASE + chemin, {
      'Authorization': 'Bearer ' + TOKEN,
      'Content-Type': 'application/json'
    }, corps, rappel || function () {});
  }

  function chargerEtats() {
    if (DEMO) { afficher(); return; }
    ha('GET', '/api/states', null, function (err, liste) {
      if (err || !liste) {
        bandeau(err === 401 ? 'Jeton refusé par Home Assistant : vérifiez config.js' :
          'Connexion à Home Assistant impossible, nouvel essai…', true);
        enErreur = true;
        return;
      }
      if (enErreur) { bandeau(null); enErreur = false; }
      var nouveaux = {};
      for (var i = 0; i < liste.length; i++) { nouveaux[liste[i].entity_id] = liste[i]; }
      etats = nouveaux;
      afficher();
    });
  }

  function service(domaine, action, donnees) {
    if (DEMO) { demoService(domaine, action, donnees); afficher(); return; }
    ha('POST', '/api/services/' + domaine + '/' + action, donnees, function (err) {
      if (err) { bandeau('La commande n’a pas abouti (' + domaine + '.' + action + ')', true); }
      setTimeout(chargerEtats, 700);
    });
  }

  function bandeau(texte, erreur) {
    var b = $('bandeau');
    if (!texte) { b.className = 'cache'; return; }
    b.innerHTML = echapper(texte);
    b.className = erreur ? 'erreur' : '';
  }

  /* ================================================================
   *  Choix des appareils à afficher
   * ================================================================ */
  function domaineDe(id) { return id.split('.')[0]; }

  function entites(reglage, domaines) {
    var res = [];
    var masquer = C.masquer || [];
    if (reglage && reglage !== 'auto') {
      var liste = typeof reglage === 'string' ? [reglage] : reglage;
      for (var i = 0; i < liste.length; i++) { if (etats[liste[i]]) { res.push(etats[liste[i]]); } }
      return res;
    }
    for (var id in etats) {
      if (etats.hasOwnProperty(id) && dans(domaines, domaineDe(id)) && !dans(masquer, id)) {
        res.push(etats[id]);
      }
    }
    res.sort(function (a, b) { return nomDe(a) < nomDe(b) ? -1 : 1; });
    return res;
  }

  function nomDe(e) {
    if (C.noms && C.noms[e.entity_id]) { return C.noms[e.entity_id]; }
    return (e.attributes && e.attributes.friendly_name) || e.entity_id;
  }

  function choisirTV() {
    if (C.tv && C.tv !== 'auto') { return etats[C.tv] || null; }
    var candidats = entites('auto', ['media_player']);
    for (var i = 0; i < candidats.length; i++) {
      if (/xiaomi|box|android|tv|t[ée]l[ée]/i.test(nomDe(candidats[i]) + ' ' + candidats[i].entity_id)) { return candidats[i]; }
    }
    return candidats[0] || null;
  }

  function choisirTelecommande(tv) {
    if (C.tvTelecommande && C.tvTelecommande !== 'auto') { return C.tvTelecommande; }
    if (!tv) { return null; }
    var id = 'remote.' + tv.entity_id.split('.')[1];
    if (etats[id]) { return id; }
    var r = entites('auto', ['remote']);
    return r.length ? r[0].entity_id : null;
  }

  function indispo(e) { return e.state === 'unavailable' || e.state === 'unknown'; }

  /* ================================================================
   *  Affichage
   * ================================================================ */
  function afficher() {
    var html = '';
    html += sectionLumieres();
    html += sectionRadiateurs();
    html += '<div class="section"><div class="grille">' + carteAspirateur() + carteTV() + '</div></div>';
    $('appareils').innerHTML = html;
  }

  function sectionLumieres() {
    var lampes = entites(C.lumieres, ['light']);
    var allumees = 0;
    var tuiles = '';
    for (var i = 0; i < lampes.length; i++) {
      var e = lampes[i];
      var on = e.state === 'on';
      if (on) { allumees++; }
      var etat = indispo(e) ? 'Indisponible' : (on ? 'Allumée' +
        (e.attributes.brightness ? ' · ' + Math.round(e.attributes.brightness / 2.55) + ' %' : '') : 'Éteinte');
      tuiles += '<div class="carte tiers lampe' + (on ? ' on' : '') + (indispo(e) ? ' indispo' : '') +
        '" data-action="lampe" data-id="' + e.entity_id + '">' +
        '<div class="icone">' + ICONES.lampe + '</div>' +
        '<div class="nom">' + echapper(nomDe(e)) + '</div><div class="etat">' + etat + '</div></div>';
    }
    if (!lampes.length) { tuiles = '<div class="vide">Aucune lumière trouvée dans Home Assistant.</div>'; }
    return '<div class="section"><div class="section-titre"><span>Lumières</span>' +
      (allumees ? '<span class="lien" data-action="tout-eteindre">Tout éteindre (' + allumees + ')</span>' : '') +
      '</div><div class="grille">' + tuiles + '</div></div>';
  }

  /* Modes des radiateurs (Tuya / Smart Life et autres) traduits en français */
  var PRESETS = {
    eco: 'Éco', comfort: 'Confort', away: 'Absent', home: 'Maison', sleep: 'Nuit', boost: 'Boost',
    anti_frost: 'Hors-gel', antifrost: 'Hors-gel', frost_protection: 'Hors-gel', auto: 'Auto',
    manual: 'Manuel', program: 'Programme', schedule: 'Programme', holiday: 'Vacances'
  };
  function nomPreset(p) { return PRESETS[('' + p).toLowerCase().replace(/[ -]/g, '_')] || p; }

  function sectionRadiateurs() {
    var rads = entites(C.radiateurs, ['climate']);
    if (!rads.length) { return ''; }
    var cartes = '';
    for (var i = 0; i < rads.length; i++) {
      var e = rads[i];
      var a = e.attributes;
      var eteint = e.state === 'off';
      var chauffe = a.hvac_action === 'heating';
      var consigne = consignes[e.entity_id] ? consignes[e.entity_id].valeur : a.temperature;
      var etat = indispo(e) ? 'Indisponible' : eteint ? 'Éteint' : chauffe ? 'Chauffe' :
        (a.preset_mode && a.preset_mode !== 'none' ? 'Mode ' + nomPreset(a.preset_mode) : 'En veille');
      cartes += '<div class="carte moitie radiateur' + (eteint ? ' eteint' : '') + (chauffe ? ' chauffe' : '') +
        (indispo(e) ? ' indispo' : '') + '">' +
        '<div class="entete"><div><div class="nom">' + echapper(nomDe(e)) + '</div>' +
        '<div class="etat">' + etat + '</div></div>' +
        '<span class="bouton alim' + (eteint ? '' : ' on') + '" data-action="radiateur-alim" data-id="' + e.entity_id + '">' +
        ICONES.alim + '</span></div>' +
        '<div class="actuelle">Pièce : ' + nombre(a.current_temperature) + '°</div>' +
        '<div class="reglage">' +
        '<span class="bouton" data-action="radiateur-moins" data-id="' + e.entity_id + '">−</span>' +
        '<span class="consigne">' + nombre(consigne) + '°</span>' +
        '<span class="bouton" data-action="radiateur-plus" data-id="' + e.entity_id + '">+</span>' +
        '</div></div>';
    }
    return '<div class="section"><div class="section-titre"><span>Radiateurs</span></div>' +
      '<div class="grille">' + cartes + '</div></div>';
  }

  var ETATS_ASPI = {
    cleaning: 'Nettoyage en cours', docked: 'Sur sa base', returning: 'Retour à la base',
    paused: 'En pause', idle: 'À l’arrêt', error: 'Erreur : vérifiez l’aspirateur',
    unavailable: 'Indisponible', unknown: 'Indisponible'
  };

  function batterieAspirateur(e) {
    if (e.attributes.battery_level !== undefined) { return e.attributes.battery_level; }
    var s = etats['sensor.' + e.entity_id.split('.')[1] + '_battery'];
    return s && !isNaN(parseFloat(s.state)) ? Math.round(parseFloat(s.state)) : null;
  }

  function carteAspirateur() {
    var e = C.aspirateur && C.aspirateur !== 'auto' ? etats[C.aspirateur] : entites('auto', ['vacuum'])[0];
    if (!e) { return ''; }
    var bat = batterieAspirateur(e);
    var nettoie = e.state === 'cleaning';
    return '<div class="carte moitie gros-appareil' + (nettoie ? ' actif-vert' : '') + (indispo(e) ? ' indispo' : '') + '">' +
      '<div class="entete"><div class="icone">' + ICONES.aspirateur + '</div>' +
      '<div class="titre-bloc"><div class="nom">' + echapper(nomDe(e)) + '</div>' +
      '<div class="etat">' + (ETATS_ASPI[e.state] || e.state) + '</div></div>' +
      (bat !== null ? '<span class="batterie">' + bat + ' %</span>' : '') + '</div>' +
      '<div class="rangee">' +
      (nettoie ? '<span class="bouton texte petit" data-action="aspi" data-service="pause" data-id="' + e.entity_id + '">Pause</span>'
               : '<span class="bouton texte petit actif" data-action="aspi" data-service="start" data-id="' + e.entity_id + '">Lancer le ménage</span>') +
      (e.state !== 'docked' ? '<span class="bouton texte petit" data-action="aspi" data-service="return_to_base" data-id="' + e.entity_id + '">Retour base</span>' : '') +
      '</div></div>';
  }

  var ETATS_TV = {
    off: 'Éteinte', standby: 'En veille', on: 'Allumée', idle: 'Allumée',
    playing: 'Lecture en cours', paused: 'En pause', unavailable: 'Indisponible', unknown: 'Indisponible'
  };

  function carteTV() {
    var e = choisirTV();
    if (!e) { return ''; }
    var allumee = !(e.state === 'off' || e.state === 'standby' || indispo(e));
    var appli = e.attributes.app_name ? ' · ' + e.attributes.app_name : '';
    var html = '<div class="carte moitie gros-appareil' + (allumee ? ' actif-vert' : '') + (indispo(e) ? ' indispo' : '') + '">' +
      '<div class="entete"><div class="icone">' + ICONES.tv + '</div>' +
      '<div class="titre-bloc"><div class="nom">' + echapper(nomDe(e)) + '</div>' +
      '<div class="etat">' + (ETATS_TV[e.state] || e.state) + (allumee ? echapper(appli) : '') + '</div></div>' +
      '<span class="bouton alim' + (allumee ? ' on-vert' : '') + '" data-action="tv-alim" data-id="' + e.entity_id + '">' + ICONES.alim + '</span></div>';
    if (allumee) {
      html += '<div class="rangee">' +
        '<span class="bouton petit" data-action="tv" data-service="volume_down" data-id="' + e.entity_id + '">Vol −</span>' +
        '<span class="bouton petit" data-action="tv" data-service="volume_up" data-id="' + e.entity_id + '">Vol +</span>' +
        '<span class="bouton petit" data-action="tv" data-service="media_play_pause" data-id="' + e.entity_id + '">▶︎ ❚❚</span>' +
        (choisirTelecommande(e) ? '<span class="bouton petit" data-action="tv-accueil" data-id="' + e.entity_id + '">Accueil</span>' : '') +
        '</div><div class="rangee" style="margin-top:2px">';
      var applis = C.applisTV || [];
      for (var i = 0; i < applis.length; i++) {
        html += '<span class="bouton petit texte" data-action="tv-appli" data-appli="' + echapper(applis[i].id) +
          '" data-id="' + e.entity_id + '">' + echapper(applis[i].nom) + '</span>';
      }
      html += '</div>';
    }
    return html + '</div>';
  }

  /* ================================================================
   *  Actions au toucher
   * ================================================================ */
  function cibleAction(el) {
    while (el && el !== document) {
      if (el.getAttribute && el.getAttribute('data-action')) { return el; }
      el = el.parentNode;
    }
    return null;
  }

  function ajusterConsigne(id, sens) {
    var e = etats[id];
    if (!e) { return; }
    var a = e.attributes;
    var pas = a.target_temp_step || 0.5;
    var base = consignes[id] ? consignes[id].valeur : (a.temperature || 19);
    var v = Math.round((base + sens * pas) / pas) * pas;
    v = Math.max(a.min_temp || 7, Math.min(a.max_temp || 30, v));
    consignes[id] = { valeur: v };
    afficher();
    // On attend que l'utilisateur ait fini d'appuyer avant d'envoyer
    clearTimeout(minuteurs[id]);
    minuteurs[id] = setTimeout(function () {
      service('climate', 'set_temperature', { entity_id: id, temperature: v });
      setTimeout(function () {
        if (consignes[id] && consignes[id].valeur === v) { delete consignes[id]; afficher(); }
      }, 6000);
    }, 1200);
  }

  function basculerRadiateur(id) {
    var e = etats[id];
    if (!e) { return; }
    if (e.state === 'off') {
      var modes = e.attributes.hvac_modes || ['heat'];
      var mode = dans(modes, 'heat') ? 'heat' : (dans(modes, 'auto') ? 'auto' : modes[0]);
      service('climate', 'set_hvac_mode', { entity_id: id, hvac_mode: mode });
    } else {
      service('climate', 'set_hvac_mode', { entity_id: id, hvac_mode: 'off' });
    }
  }

  function surToucher(ev) {
    activite();
    var veille = $('veille');
    if (veille.className !== 'cache') {
      veille.className = 'cache';
      ev.preventDefault();
      return;
    }
    var el = cibleAction(ev.target);
    if (!el) { return; }
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');
    var e = id ? etats[id] : null;

    switch (action) {
      case 'lampe':
        if (e && !indispo(e)) {
          e.state = e.state === 'on' ? 'off' : 'on'; // réaction immédiate à l'écran
          afficher();
          service(domaineDe(id) === 'light' ? 'light' : 'homeassistant', 'toggle', { entity_id: id });
        }
        break;
      case 'tout-eteindre':
        var ids = [];
        var lampes = entites(C.lumieres, ['light']);
        for (var i = 0; i < lampes.length; i++) {
          if (lampes[i].state === 'on') { ids.push(lampes[i].entity_id); lampes[i].state = 'off'; }
        }
        afficher();
        if (ids.length) { service('homeassistant', 'turn_off', { entity_id: ids }); }
        break;
      case 'radiateur-plus': ajusterConsigne(id, 1); break;
      case 'radiateur-moins': ajusterConsigne(id, -1); break;
      case 'radiateur-alim': basculerRadiateur(id); break;
      case 'aspi': service('vacuum', el.getAttribute('data-service'), { entity_id: id }); break;
      case 'tv-alim':
        service('media_player', e && (e.state === 'off' || e.state === 'standby') ? 'turn_on' : 'turn_off', { entity_id: id });
        break;
      case 'tv': service('media_player', el.getAttribute('data-service'), { entity_id: id }); break;
      case 'tv-accueil':
        service('remote', 'send_command', { entity_id: choisirTelecommande(e), command: 'HOME' });
        break;
      case 'tv-appli':
        service('media_player', 'play_media', {
          entity_id: id, media_content_type: 'app', media_content_id: el.getAttribute('data-appli')
        });
        break;
    }
  }

  /* ================================================================
   *  Mode démo : appareils fictifs pour essayer l'écran
   * ================================================================ */
  function demoEntite(id, state, attr) { etats[id] = { entity_id: id, state: state, attributes: attr }; }

  function demoInit() {
    demoEntite('light.salon', 'on', { friendly_name: 'Salon', brightness: 200 });
    demoEntite('light.cuisine', 'off', { friendly_name: 'Cuisine' });
    demoEntite('light.chambre', 'off', { friendly_name: 'Chambre' });
    demoEntite('light.bureau', 'on', { friendly_name: 'Bureau', brightness: 128 });
    demoEntite('light.entree', 'off', { friendly_name: 'Entrée' });
    demoEntite('light.terrasse', 'off', { friendly_name: 'Terrasse' });
    var rad = { hvac_modes: ['off', 'heat'], min_temp: 7, max_temp: 28, target_temp_step: 0.5 };
    demoEntite('climate.salon', 'heat', extend({ friendly_name: 'Salon', current_temperature: 19.4, temperature: 20.5, hvac_action: 'heating' }, rad));
    demoEntite('climate.chambre', 'heat', extend({ friendly_name: 'Chambre', current_temperature: 18.2, temperature: 18, hvac_action: 'idle' }, rad));
    demoEntite('climate.salle_de_bain', 'off', extend({ friendly_name: 'Salle de bain', current_temperature: 17.1, temperature: 21, hvac_action: 'off' }, rad));
    demoEntite('climate.bureau', 'heat', extend({ friendly_name: 'Bureau', current_temperature: 19.8, temperature: 19, hvac_action: 'idle' }, rad));
    demoEntite('vacuum.deebot', 'docked', { friendly_name: 'Aspirateur Ecovacs', battery_level: 100 });
    demoEntite('media_player.xiaomi_box', 'off', { friendly_name: 'Xiaomi Box' });
    demoEntite('remote.xiaomi_box', 'off', { friendly_name: 'Xiaomi Box' });
  }

  function extend(a, b) { for (var k in b) { if (b.hasOwnProperty(k)) { a[k] = b[k]; } } return a; }

  function demoService(domaine, action, d) {
    var ids = d.entity_id instanceof Array ? d.entity_id : [d.entity_id];
    for (var i = 0; i < ids.length; i++) {
      var e = etats[ids[i]];
      if (!e) { continue; }
      if (action === 'turn_off' && domaine === 'homeassistant') { e.state = 'off'; }
      if (domaine === 'climate' && action === 'set_temperature') { e.attributes.temperature = d.temperature; }
      if (domaine === 'climate' && action === 'set_hvac_mode') { e.state = d.hvac_mode; }
      if (domaine === 'climate') {
        e.attributes.hvac_action = e.state === 'off' ? 'off' :
          (e.attributes.temperature > e.attributes.current_temperature ? 'heating' : 'idle');
      }
      if (domaine === 'vacuum') {
        e.state = { start: 'cleaning', pause: 'paused', return_to_base: 'returning' }[action] || e.state;
        if (e.state === 'returning') { demoRetourBase(e); }
      }
      if (domaine === 'media_player') {
        if (action === 'turn_on') { e.state = 'idle'; e.attributes.app_name = 'Accueil'; }
        if (action === 'turn_off') { e.state = 'off'; }
        if (action === 'media_play_pause') { e.state = e.state === 'playing' ? 'paused' : 'playing'; }
        if (action === 'play_media') {
          e.state = 'playing';
          for (var j = 0; j < (C.applisTV || []).length; j++) {
            if (C.applisTV[j].id === d.media_content_id) { e.attributes.app_name = C.applisTV[j].nom; }
          }
        }
      }
      if (domaine === 'remote') { etats['media_player.xiaomi_box'].attributes.app_name = 'Accueil'; }
    }
  }

  function demoRetourBase(e) {
    setTimeout(function () { if (e.state === 'returning') { e.state = 'docked'; afficher(); } }, 4000);
  }

  /* ================================================================
   *  Démarrage
   * ================================================================ */
  // Nécessaire pour que les effets :active fonctionnent sur iOS
  document.addEventListener('touchstart', function () {}, true);
  document.addEventListener('click', surToucher, false);

  majHorloge();
  setInterval(majHorloge, 1000);

  chargerMeteo();
  setInterval(chargerMeteo, 15 * 60000);

  if (DEMO) {
    demoInit();
    bandeau('Mode démo : appareils fictifs. Ajoutez votre jeton Home Assistant dans config.js.');
    setTimeout(function () { if (!enErreur) { bandeau(null); } }, 10000);
  }
  chargerEtats();
  setInterval(chargerEtats, (C.rafraichissementSecondes || 5) * 1000);
})();
