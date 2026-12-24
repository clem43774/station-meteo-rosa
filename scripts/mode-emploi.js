// Refait mode-emploi-vitrine.pdf : captures de la vraie page avec des données inventées,
// puis mise en page de source/mode-emploi.html (chaque <img data-vue="nom"> reçoit sa capture).
// Usage : python3 scripts/construire.py && node scripts/mode-emploi.js   (Playwright et Chromium nécessaires)
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path');
const RACINE = path.join(__dirname, '..');
const HEURE = '2027-01-05T09:33:00+01:00';                     // un mardi de cours, semaine A

// ---------- données inventées ----------
const heures = (n, f) => Array.from({ length:n }, (x, i) => f(i));
const J = heures(7, (i) => '2027-01-' + String(5 + i).padStart(2, '0'));
const METEO = {
  current:{ time:'2027-01-05T09:30', temperature_2m:6.4, apparent_temperature:3.8, relative_humidity_2m:78, weather_code:2, wind_speed_10m:14, wind_gusts_10m:27, wind_direction_10m:240, precipitation:0, uv_index:0.6, is_day:1, cloud_cover:45, surface_pressure:1016, pressure_msl:1021 },
  hourly:{ time:heures(168, (i) => J[Math.floor(i / 24)] + 'T' + String(i % 24).padStart(2, '0') + ':00'), temperature_2m:heures(168, (i) => 6 + Math.round(4 * Math.sin((i % 24 - 9) / 24 * 6.28))), apparent_temperature:heures(168, () => 4), weather_code:heures(168, (i) => i % 24 > 14 ? 61 : 2), precipitation_probability:heures(168, (i) => i % 24 > 14 ? 60 : 10), precipitation:heures(168, () => 0), wind_speed_10m:heures(168, () => 14), wind_gusts_10m:heures(168, () => 27), uv_index:heures(168, () => 1), relative_humidity_2m:heures(168, () => 78), is_day:heures(168, (i) => i % 24 > 8 && i % 24 < 17 ? 1 : 0) },
  daily:{ time:J, weather_code:[2, 61, 3, 1, 2, 80, 3], temperature_2m_max:[9, 8, 7, 6, 8, 9, 7], temperature_2m_min:[3, 4, 2, 0, 1, 4, 3], precipitation_probability_max:[40, 70, 20, 5, 10, 80, 20], precipitation_sum:[0, 4, 0, 0, 0, 6, 0], wind_speed_10m_max:heures(7, () => 20), wind_gusts_10m_max:heures(7, () => 35), uv_index_max:heures(7, () => 1), sunrise:J.map((d) => d + 'T08:43'), sunset:J.map((d) => d + 'T17:08'), snowfall_sum:heures(7, () => 0), apparent_temperature_max:heures(7, () => 6), apparent_temperature_min:heures(7, () => 0) },
};
const TABLEUR = {
  'Flash info':'Message,Du,Au\nInscriptions au cross jusqu\'à vendredi,04/01/2027,08/01/2027\nCollecte de bouchons au CDI,,\nRetour des livres empruntés,08/01/2027,04/01/2027\n',
  Menus:'Date,Entrée,Plat,Accompagnement,Fromage,Dessert,Pictos,Allergènes\n05/01/2027,Carottes râpées bio,Poulet rôti,Haricots verts,Emmental,Compote de pommes,local,Lait\n06/01/2027,Salade verte,Lasagnes aux légumes,,Yaourt,Orange,végétarien,"Gluten, lait"\n07/01/2027,Betteraves,Poisson pané,Riz,Camembert,Kiwi,,Poisson\n08/01/2027,Soupe de potiron,Couscous,Semoule,Brie,Galette des rois,fait maison,Gluten\n',
  Agenda:'Date,Heure,Fin,Événement,Lieu\n07/01/2027,17:00,19:00,Conseil d\'administration,Salle de réunion\n12/01/2027,18:00,20:00,Réunion parents-professeurs de 3e,Réfectoire\n',
  Affiches:'Titre,Texte,Ligne du bas,Pictogramme,Couleur,Du,Au\nPortes ouvertes,Venez découvrir le collège et ses projets !,Samedi 16 janvier · 9 h - 12 h,🎒,rose,04/01/2027,16/01/2027\n',
  Anniversaires:'Prénom,Nom,Classe,Date de naissance\nCamille,A.,6eme1,05/01/2015\nNoé,B.,5eme3,08/01/2014\n',
  'Vie scolaire':'Date,Heure,Classe,Information,Salle\n05/01/2027,10h-11h,5eme2,Cours de musique déplacé,Salle 12\n',
  Scores:'Concours,Équipe,Points,Détail\nDéfi lecture,6eme1,42,\nDéfi lecture,6eme2,38,\n',
  Clubs:'Jour,Club,Heure,Salle,Détail\nmardi,Échecs,12h30-13h20,14,Débutants bienvenus\njeudi,Chorale,13h00,Musique,\n',
  CDI:'Rubrique,Titre,Auteur,Avis,Proposé par\nLivre de la semaine,Le Petit Prince,Antoine de Saint-Exupéry,Un livre court et très beau.,Le CDI\n',
  Sonneries:'Jour,Cours,Début,Fin\n', Urgence:'Message d\'urgence,Titre,Type,Jusqu\'à\n', Galerie:'Image,Légende,Du,Au\n',
  Formulaire:'Horodateur,Type,Message,Titre,Jour,Jusqu\'au,Code,Validé\n05/01/2027 08:12:00,Message dans le bandeau,Le club échecs reprend ce midi en salle 14,,,,rosa,FALSE\n05/01/2027 08:47:00,Affiche plein écran,Apportez vos jeux et vos livres en bon état jusqu\'au 15 janvier.,Grande collecte solidaire,,15/01/2027,rosa,FALSE\n',
};
const REGLAGES = { sleep:{ on:false }, autoPlay:false, decor:'off', autoReload:false, sheet:{ url:'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit' }, form:{ code:'rosa' } };
const VACANCES = { at:Date.parse(HEURE), src:'demo', periods:[['Noël', '2026-12-19', '2027-01-04'], ['Hiver', '2027-02-06', '2027-02-22'], ['Printemps', '2027-04-03', '2027-04-19'], ['Été', '2027-07-03', '2027-09-01']].map((p) => ({ name:'Vacances de ' + p[0], start:p[1], end:p[2] })) };

(async () => {
  const serveur = http.createServer((q, r) => {
    const f = path.join(RACINE, path.basename(q.url.split('?')[0]));
    if (!/\/(vitrine\.html)$/.test(q.url.split('?')[0])) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(fs.readFileSync(f));
  });
  await new Promise((ok) => serveur.listen(0, ok));
  const PAGE = 'http://localhost:' + serveur.address().port + '/vitrine.html';
  const browser = await chromium.launch({ args:['--lang=fr-FR'], env:Object.assign({}, process.env, { LANGUAGE:'fr', LANG:'fr_FR.UTF-8' }) }), vues = {};

  async function ouvrir(){
    const ctx = await browser.newContext({ viewport:{ width:1600, height:900 }, deviceScaleFactor:2, timezoneId:'Europe/Paris', locale:'fr-FR', serviceWorkers:'block' });
    await ctx.route(/^https:/, (r) => {
      const u = new URL(r.request().url()), o = u.searchParams.get('sheet'), cors = { 'access-control-allow-origin':'*' };
      if (u.host === 'docs.google.com') return r.fulfill({ headers:cors, contentType:'text/csv', body:TABLEUR[o] || TABLEUR['Flash info'] });
      if (u.host === 'api.open-meteo.com') return r.fulfill({ headers:cors, json:METEO });
      if (u.host === 'site.api.espn.com' || u.host === 'data.iledefrance-mobilites.fr') return r.fulfill({ headers:cors, json:{ events:[], results:[] } });
      if (u.host === 'clem43774.github.io') return r.fulfill({ headers:cors, body:'vitrine-version' });
      if (u.host === 'data.education.gouv.fr') return r.fulfill({ headers:cors, contentType:'text/html', body:'<h1>Accès refusé</h1>' });
      return r.abort();
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => { throw e; });
    await page.clock.install({ time:new Date(HEURE) });
    await ctx.addInitScript((s) => { if (!localStorage.getItem('rosaTvWizardDone')) Object.keys(s).forEach((k) => localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k]))); },
      { rosaTvWizardDone:'1', rosaTv2Settings:REGLAGES, rosaTvCalendar:VACANCES, rosaTvLastBackup:String(Date.parse(HEURE) - 3 * 864e5) });
    await page.goto(PAGE); await page.addStyleTag({ content:'.toasts{ display:none !important; }' }); await page.waitForTimeout(1500);
    return page;
  }
  const onglet = (p, t) => p.evaluate((n) => { if (!document.getElementById('drawer').classList.contains('open')) document.getElementById('settingsBtn').click(); document.querySelector('[data-tab="' + n + '"]').click(); }, t);
  const fermer = (p) => p.evaluate(() => { if (document.getElementById('drawer').classList.contains('open')) document.getElementById('drawerClose').click(); });
  const jpg = async (nom, cible, opt) => { vues[nom] = 'data:image/jpeg;base64,' + (await cible.screenshot(Object.assign({ type:'jpeg', quality:86 }, opt))).toString('base64'); };
  // capture depuis le haut du premier élément jusqu'au bas du dernier (panneau des réglages)
  const zone = async (p, nom, haut, bas, marge = 8) => {
    await p.setViewportSize({ width:1600, height:2600 }); await p.waitForTimeout(300);
    await p.locator(haut).first().scrollIntoViewIfNeeded(); await p.locator(bas).last().scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
    const a = await p.locator(haut).first().boundingBox(), b = await p.locator(bas).last().boundingBox(), s = await p.locator(haut).first().evaluate((e) => { const r = (e.closest('.section') || e).getBoundingClientRect(); return [r.left, r.width]; });
    await jpg(nom, p, { clip:{ x:s[0], y:Math.max(0, a.y - marge), width:s[1], height:b.y + b.height - a.y + 2 * marge } });
    await p.setViewportSize({ width:1600, height:900 }); await p.waitForTimeout(300);
  };

  const p = await ouvrir();
  // une affiche faite à la main, puis des diapos automatiques
  await p.click('#posterBtn'); await p.waitForTimeout(300);
  await p.fill('#pTitle', 'Tournoi de badminton'); await p.fill('#pText', 'Inscriptions auprès de vos professeurs d\'EPS. Débutants bienvenus !'); await p.fill('#pFoot', 'Mercredi 13 janvier · 13 h 30 · Gymnase'); await p.fill('#pEmoji', '🏸');
  await p.evaluate(() => document.querySelectorAll('#pThemes button')[1].click()); await p.waitForTimeout(400);
  await jpg('affiche', p.locator('#posterModal .modal'));
  await p.click('#posterSave'); await p.waitForTimeout(500);
  await onglet(p, 'show');
  for (const t of ['canteen', 'weather', 'sheetposters', 'job', 'agenda', 'quiz']) await p.evaluate((x) => { const b = document.querySelector('[data-special="' + x + '"]'); if (!b) throw new Error('diapo ' + x); b.click(); }, t);
  await p.waitForTimeout(600);
  const montre = async (type) => { await p.evaluate((t) => { const i = [...document.querySelectorAll('.thumb')].findIndex((x) => x.querySelector('.thumb-icon.' + t)); if (i < 0) throw new Error('vignette ' + t); document.querySelectorAll('.thumb')[i].click(); }, type); await p.waitForTimeout(1300); };
  await fermer(p); await montre('canteen');
  await jpg('regie', p);
  await jpg('tv-menu', p.locator('#frame'));
  await montre('job'); await jpg('tv-metier', p.locator('#frame'));
  // diapos automatiques
  await onglet(p, 'show'); await p.evaluate(() => document.querySelectorAll('.pane[data-pane="show"] details.grp').forEach((d, i) => { d.open = i === 0; }));
  await zone(p, 'autos', '.pane[data-pane="show"] details.grp', '.pane[data-pane="show"] details.grp');
  // tableur : lecture, contrôle, envois à valider
  await onglet(p, 'sheet'); await p.waitForTimeout(500);
  await zone(p, 'tableur', '#sheetUrl', '#sheetIssues');
  await zone(p, 'valider', '#sFormApprove', '#formWait', 12);
  // horaires
  await onglet(p, 'hours'); await p.evaluate(() => document.querySelector('[data-bind="sleep.on"]').click()); await p.waitForTimeout(200); await zone(p, 'veille', '#sleepDays', '#sleepInfo'); await zone(p, 'semaine', '#abSection', '#abSection', 0);
  // planning
  await onglet(p, 'stats'); await zone(p, 'planning', '#plDate', '#plResult');
  // test de la TV et sauvegarde
  await onglet(p, 'system'); await p.click('#diagGo'); await p.waitForFunction(() => document.querySelector('#diagResult .dg-sum') && !document.getElementById('diagGo').disabled, null, { timeout:40000 });
  await zone(p, 'test', '#diagSection', '#diagResult .svc >> nth=0', 0);
  // message d'urgence, sur la TV
  await fermer(p); await onglet(p, 'show'); await p.selectOption('#urgKind', 'exercice'); await p.waitForTimeout(200);
  await p.fill('#urgText', 'Rejoignez la cour dans le calme, avec votre classe.'); 
  await p.evaluate(() => document.getElementById('urgGo').click()); await p.waitForTimeout(700);
  const oui = p.locator('.modal-backdrop.open button.btn-danger, .modal-backdrop.open button.btn-urgent'); if (await oui.count()) await oui.first().click();
  await p.waitForTimeout(1200); await p.evaluate(() => { const d = document.getElementById('drawerClose'); if (document.getElementById('drawer').classList.contains('open')) d.click(); }); await p.waitForTimeout(500);
  await jpg('tv-urgence', p.locator('#frame'));

  // ---------- mise en page ----------
  if (process.env.VUES) for (const n in vues) fs.writeFileSync(path.join(process.env.VUES, n + '.jpg'), Buffer.from(vues[n].split(',')[1], 'base64'));
  const src = path.join(RACINE, 'source', 'mode-emploi.html');
  if (fs.existsSync(src)){
    // espaces insécables devant la ponctuation double et dans les guillemets
    const html = fs.readFileSync(src, 'utf8').replace(/« /g, '«\u00a0').replace(/ (»|[!?](?![\w-])|:(?= |<))/g, '\u00a0$1').replace(/data-vue="([\w-]+)"/g, (m, n) => { if (!vues[n]) throw new Error('capture inconnue : ' + n); return 'src="' + vues[n] + '"'; });
    const d = await (await browser.newContext()).newPage();
    await d.setContent(html, { waitUntil:'load' });
    await d.emulateMedia({ media:'print' });
    const trop = await d.$$eval('.page', (x) => x.map((e, i) => e.scrollHeight > e.clientHeight + 1 ? (i + 1) + ' (' + (e.scrollHeight - e.clientHeight) + ' px)' : 0).filter(Boolean));
    if (trop.length) throw new Error('page(s) trop pleine(s) : ' + trop.join(', '));
    const sortie = path.join(RACINE, 'mode-emploi-vitrine.pdf');
    await d.pdf({ path:sortie, preferCSSPageSize:true, printBackground:true, tagged:true, outline:true });
    console.log('mode-emploi-vitrine.pdf : ' + Math.round(fs.statSync(sortie).size / 1024) + ' Ko');
  }
  await browser.close(); serveur.close();
})().catch((e) => { console.error(e); process.exit(1); });
