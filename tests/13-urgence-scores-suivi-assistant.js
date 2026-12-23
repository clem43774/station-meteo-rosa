// Tour 7 : urgence, vie scolaire, menu enrichi, conseils météo, scores, décor, statistiques, planning, assistant.
const { chromium } = require('playwright');
const OUT = __dirname + '/.sortie/';
const CORS = { 'access-control-allow-origin':'*', 'content-type':'text/csv; charset=utf-8' };
const ONLY = process.env.ONLY || 'ABCD';
const URL_SHEET = 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit?usp=sharing';

function weatherJson(day){
  const hours = [], probs = [];
  for (let h = 0; h < 24; h++){ hours.push(day + 'T' + String(h).padStart(2, '0') + ':00'); probs.push(h === 11 ? 80 : 10); }
  const days = [day, '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'];
  const rep = (v) => days.map(() => v);
  return {
    current:{ temperature_2m:3, apparent_temperature:-1, weather_code:3, wind_speed_10m:20, wind_gusts_10m:45, relative_humidity_2m:80, is_day:1 },
    hourly:{ time:hours, temperature_2m:hours.map(() => 4), weather_code:hours.map(() => 61), precipitation_probability:probs, is_day:hours.map((_, i) => (i > 7 && i < 17 ? 1 : 0)) },
    daily:{ time:days, weather_code:rep(61), temperature_2m_max:rep(7), temperature_2m_min:rep(1), precipitation_sum:rep(3), precipitation_probability_max:rep(80), uv_index_max:rep(1), wind_gusts_10m_max:rep(72), snowfall_sum:rep(0), sunrise:rep(day + 'T08:40'), sunset:rep(day + 'T16:55') }
  };
}

async function setup(browser, opts){
  opts = opts || {};
  const ctx = await browser.newContext({ viewport:{ width:1600, height:900 }, timezoneId:'Europe/Paris', locale:'fr-FR', acceptDownloads:true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|CORS/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('dialog', (d) => { page._dialogs = (page._dialogs || []).concat(d.message()); d.accept(); });
  for (const h of ['site.api.espn.com', 'data.education.gouv.fr', 'data.iledefrance-mobilites.fr', 'raw.githubusercontent.com']) await page.route('**/' + h + '/**', (r) => r.abort());
  if (opts.weather) await page.route('**/api.open-meteo.com/**', (r) => r.fulfill({ headers:{ 'access-control-allow-origin':'*', 'content-type':'application/json' }, body:JSON.stringify(weatherJson(opts.weather)) }));
  else await page.route('**/api.open-meteo.com/**', (r) => r.abort());
  if (opts.sheets) await page.route('**/docs.google.com/spreadsheets/d/**', (r) => {
    const name = new URL(r.request().url()).searchParams.get('sheet');
    const S = opts.sheets();
    r.fulfill({ headers:CORS, body: S[name] !== undefined ? S[name] : S._first });
  });
  if (opts.time) await page.clock.install({ time:new Date(opts.time) });
  await page.goto('http://localhost:8765/vitrine.html');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); });
  if (opts.settings !== null) await page.evaluate((s) => { localStorage.setItem('rosaTv2Settings', JSON.stringify(s)); }, opts.settings || { sleep:{ on:false }, autoPlay:false });
  await page.reload();
  await page.waitForTimeout(1200);
  return { ctx, page, errors };
}
const text = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\n+/g, ' / ') : null; }, sel);
const vis = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !!(e.offsetWidth || e.offsetHeight); }, sel);
const slide = (page) => page.evaluate(() => document.querySelector('.frame').dataset.slide);
const thumbs = (page) => page.$$eval('.thumb', (t) => t.map((x) => x.querySelector('.thumb-name').textContent + (x.querySelector('.thumb-flag') ? ' (' + x.querySelector('.thumb-flag').textContent + ')' : '')).join(' | '));

(async () => {
  const browser = await chromium.launch();

  // ================= A. Tableur : vie scolaire, scores, menu enrichi, conseils météo =================
  if (ONLY.includes('A')){
    const SHEETS = {
      _first: 'Message,Du,Au\nRéunion parents-profs mardi,,\n',
      'Flash info': 'Message,Du,Au\nRéunion parents-profs mardi,,\n',
      'Menus': 'Date,Entrée,Plat,Accompagnement,Fromage,Dessert,Pictos,Allergènes\n'
        + '17/12/2026,Carottes râpées bio,Lasagnes végétariennes maison,Salade verte,Emmental,Compote de pommes,sans porc,"Gluten, lait, œuf"\n',
      'Vie scolaire': 'Date,Heure,Classe,Information,Salle\n'
        + '17/12/2026,8h-10h,5eB,Pas de cours de mathématiques,\n'
        + '17/12/2026,14h,4eA,Cours d\'anglais déplacé,B12\n'
        + '17/12/2026,,Tous,Sortie au théâtre des 3e annulée,\n'
        + '18/12/2026,10h,6eC,Pas de cours de SVT,\n'
        + '01/12/2026,,3eA,Ancien,\n',
      'Scores': 'Concours,Équipe,Points,Détail\n'
        + 'Défi lecture,5eB,"1 250",\nDéfi lecture,6eA,980,\nDéfi lecture,4eC,1 410,meilleure progression\nDéfi lecture,3eB,"700,5",\nDéfi lecture,5eA,980,\n'
        + 'Cross,Rouge,42,\nCross,Bleu,57,\nCross,Vert,abc,\n',
      'Urgence': 'Message d\'urgence,Titre,Type,Jusqu\'à\n'
    };
    const { page, errors } = await setup(browser, { time:'2026-12-17T09:30:00+01:00', weather:'2026-12-17', sheets:() => SHEETS });
    await page.click('#settingsBtn');
    await page.click('[data-tab="sheet"]');
    await page.fill('#sheetUrl', URL_SHEET);
    await page.click('#sheetLoad');
    await page.waitForTimeout(2500);
    console.log('A. état tableur =', await text(page, '#sheetStatus'));
    await page.click('[data-tab="show"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="canteen"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="viesco"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="scores"]');
    await page.click('#drawerClose');
    await page.waitForTimeout(500);
    console.log('A. vignettes =', await thumbs(page));
    const tick = await page.evaluate(() => [...document.querySelectorAll('#tickerInner .ticker-copy:first-child span')].map((s) => s.textContent));
    console.log('A. bandeau =', tick.join('  ◆  '));
    // vie scolaire
    const idx = async (name) => page.$$eval('.thumb', (t, n) => t.findIndex((x) => x.querySelector('.thumb-name').textContent === n) + 1, name);
    await page.click('.thumb:nth-child(' + (await idx('Vie scolaire')) + ')');
    await page.waitForTimeout(1200);
    console.log('A. diapo =', await slide(page), '| contenu =', await text(page, '.media .layer.show'));
    await page.screenshot({ path: OUT + '110-vie-scolaire.png' });
    // scores
    await page.click('.thumb:nth-child(' + (await idx('Tableau des scores')) + ')');
    await page.waitForTimeout(1500);
    console.log('A. scores : pages =', await page.$$eval('.media .layer.show .page', (p) => p.length), '| page 1 =', await text(page, '.media .layer.show .page.on'));
    await page.screenshot({ path: OUT + '111-scores.png' });
    // cantine
    await page.click('.thumb:nth-child(' + (await idx('Menu de la cantine')) + ')').catch(async () => { await page.click('.thumb:nth-child(1)'); });
    await page.waitForTimeout(1500);
    console.log('A. cantine : diapo =', await slide(page), '| pictos =', await text(page, '.cs-tags'), '| allergènes =', await text(page, '.cs-allerg'));
    await page.screenshot({ path: OUT + '112-menu-pictos.png' });
    // réglages : désactiver les conseils météo
    await page.click('#settingsBtn');
    await page.click('[data-tab="flash"]').catch(() => {});
    await page.evaluate(() => { const c = document.querySelector('[data-bind="weatherTips"]'); c.click(); });
    await page.waitForTimeout(500);
    const tick2 = await page.evaluate(() => [...document.querySelectorAll('#tickerInner .ticker-copy:first-child span')].map((s) => s.textContent));
    console.log('A. bandeau sans conseils météo =', tick2.join('  ◆  '));
    // l'après-midi : la vie scolaire montre aussi demain
    await page.clock.runFor(4 * 3600e3);
    await page.waitForTimeout(500);
    const tick3 = await page.evaluate(() => [...document.querySelectorAll('#tickerInner .ticker-copy:first-child span')].map((s) => s.textContent));
    console.log('A. bandeau à 13 h 30 =', tick3.filter((t) => /cours|Sortie/i.test(t)).join('  ◆  '));
    await page.click('#drawerClose').catch(() => {});
    await page.click('.thumb:nth-child(' + (await idx('Vie scolaire')) + ')');
    await page.waitForTimeout(1200);
    console.log('A. diapo vie scolaire à 13 h 30 =', await text(page, '.media .layer.show'));
    console.log('A. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }

  // ================= B. Message d'urgence (régie + tableur), réveil de la veille =================
  if (ONLY.includes('B')){
    let urgentCsv = 'Message d\'urgence,Titre,Type,Jusqu\'à\n';
    const SHEETS = () => ({ _first:'Message,Du,Au\nBonjour,,\n', 'Flash info':'Message,Du,Au\nBonjour,,\n', 'Urgence':urgentCsv });
    const { page, errors } = await setup(browser, { time:'2026-12-17T10:00:00+01:00', sheets:SHEETS, settings:{ sleep:{ on:false }, autoPlay:true } });
    await page.evaluate(() => {
      // deux images pour la playlist
      const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d');
      return new Promise((res) => { g.fillStyle = '#2a6'; g.fillRect(0, 0, 320, 180); c.toBlob((b) => { const dt = new DataTransfer(); dt.items.add(new File([b], 'a.png', { type:'image/png' })); dt.items.add(new File([b], 'b.png', { type:'image/png' })); const i = document.getElementById('fileInput'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles:true })); res(); }); });
    });
    await page.waitForTimeout(800);
    await page.click('#settingsBtn');
    await page.click('[data-tab="sheet"]');
    await page.fill('#sheetUrl', URL_SHEET);
    await page.click('#sheetLoad');
    await page.waitForTimeout(1500);
    await page.click('[data-tab="show"]');
    console.log('B. exemple (Information) =', await page.getAttribute('#urgTitle', 'placeholder'));
    await page.selectOption('#urgKind', 'evacuation');
    console.log('B. exemple (Évacuation) =', await page.getAttribute('#urgTitle', 'placeholder'), '/', await page.getAttribute('#urgText', 'placeholder'));
    await page.keyboard.press('Escape');
    await page.click('#drawerClose').catch(() => {});
    await page.keyboard.press(' ');
    await page.waitForTimeout(300);
    console.log('B. lecture avant =', await page.evaluate(() => document.querySelector('[data-cmd="play"]').textContent));
    await page.click('#settingsBtn');
    await page.click('[data-tab="show"]');
    await page.click('#urgGo');
    await page.waitForTimeout(500);
    console.log('B. urgence affichée =', await vis(page, '#urgent'), '| texte =', await text(page, '#urgent'), '| état =', await text(page, '#urgState'));
    await page.click('#drawerClose');
    await page.waitForTimeout(300);
    await page.screenshot({ path: OUT + '113-urgence.png' });
    const before = await slide(page);
    await page.clock.runFor(20000);
    console.log('B. diaporama figé pendant l\'urgence =', before === await slide(page), '| bouton lecture =', await page.evaluate(() => document.querySelector('[data-cmd="play"]').textContent));
    await page.click('#settingsBtn');
    await page.click('[data-tab="show"]');
    await page.click('#urgStop');
    await page.waitForTimeout(500);
    console.log('B. arrêt : affichée =', await vis(page, '#urgent'), '| lecture reprise =', await page.evaluate(() => document.querySelector('[data-cmd="play"]').textContent), '| état =', await text(page, '#urgState'));
    // arrêt automatique (15 min)
    await page.selectOption('#urgDur', '15');
    await page.selectOption('#urgKind', 'exercice');
    await page.click('#urgGo');
    await page.waitForTimeout(300);
    console.log('B. exercice affiché =', await vis(page, '#urgent'), '| état =', await text(page, '#urgState'));
    await page.click('#drawerClose');
    await page.clock.fastForward(16 * 60e3);
    await page.clock.runFor(2000);
    await page.waitForTimeout(500);
    console.log('B. après 16 min : affichée =', await vis(page, '#urgent'));

    // veille : on passe en diffusion à 19 h 30
    await page.click('#settingsBtn');
    await page.click('[data-tab="hours"]').catch(() => {});
    await page.evaluate(() => { const c = document.querySelector('[data-bind="sleep.on"]'); if (!c.checked) c.click(); });
    await page.click('#drawerClose');
    await page.keyboard.press('t');
    await page.clock.fastForward(9.5 * 3600e3 - 16 * 60e3 - 20000);
    await page.clock.runFor(65e3);
    await page.waitForTimeout(800);
    console.log('B. 19 h 30 : veille =', await vis(page, '#sleepScreen'));
    // le tableur écrit une urgence
    urgentCsv += 'Confinement : restez dans les salles,Mise à l\'abri,abri,\n';
    await page.clock.runFor(130e3);
    await page.waitForTimeout(1500);
    console.log('B. urgence du tableur : affichée =', await vis(page, '#urgent'), '| veille =', await vis(page, '#sleepScreen'), '| texte =', await text(page, '#urgent'));
    await page.screenshot({ path: OUT + '114-urgence-tableur.png' });
    // effacée dans le tableur → retour en veille
    urgentCsv = 'Message d\'urgence,Titre,Type,Jusqu\'à\n';
    await page.clock.runFor(70e3);
    await page.waitForTimeout(1500);
    console.log('B. urgence effacée : affichée =', await vis(page, '#urgent'), '| veille =', await vis(page, '#sleepScreen'));
    console.log('B. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }

  // ================= C. Décor, statistiques, journal, planning =================
  if (ONLY.includes('C')){
    const { page, errors } = await setup(browser, { time:'2026-12-17T10:00:00+01:00', settings:{ sleep:{ on:true }, autoPlay:true } });
    console.log('C. décor auto (17 déc.) =', await page.evaluate(() => document.getElementById('decor').className), '| éléments =', await page.$$eval('#decor span', (s) => s.length));
    const tick = await page.evaluate(() => [...document.querySelectorAll('#tickerInner .ticker-copy:first-child span')].map((s) => s.textContent));
    console.log('C. bandeau (fêtes) =', tick.join(' ◆ '));
    await page.click('#settingsBtn');
    await page.click('[data-tab="screen"]');
    console.log('C. info décor =', await text(page, '#decorNow'));
    await page.selectOption('#sDecor', 'halloween');
    await page.waitForTimeout(300);
    console.log('C. décor forcé Halloween =', await page.$$eval('#decor span', (s) => [...new Set(s.map((x) => x.textContent))].join(' ')));
    await page.selectOption('#sDecor', 'off');
    await page.waitForTimeout(300);
    console.log('C. décor désactivé =', await page.evaluate(() => document.getElementById('decor').className), '| info =', await text(page, '#decorNow'));
    await page.selectOption('#sDecor', 'auto');
    await page.click('#drawerClose');
    await page.screenshot({ path: OUT + '115-decor-noel.png' });
    // diapos : météo + compte à rebours + anniversaires + 1 image
    await page.click('#settingsBtn');
    await page.click('[data-tab="show"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    for (const s of ['countdown', 'birthday', 'agenda']) await page.click('[data-special="' + s + '"]');
    await page.click('#drawerClose');
    await page.setInputFiles('#fileInput', [__dirname + '/fichiers/photo1.jpg', __dirname + '/fichiers/photo2.jpg']);
    await page.waitForTimeout(800);
    await page.keyboard.press('t');
    await page.waitForTimeout(300);
    for (let i = 0; i < 6; i++){ await page.clock.runFor(10000); await page.waitForTimeout(150); }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.click('#settingsBtn');
    await page.click('[data-tab="stats"]');
    await page.waitForTimeout(300);
    console.log('C. résumé stats =', await text(page, '#stSummary'));
    console.log('C. tableau =', await text(page, '#stTable'));
    console.log('C. journal =', await text(page, '#stLog'));
    // planning
    console.log('C. planning maintenant =', await text(page, '#plResult'));
    await page.fill('#plDate', '2026-12-19');
    await page.fill('#plTime', '10:00');
    await page.dispatchEvent('#plTime', 'change');
    await page.waitForTimeout(200);
    console.log('C. planning samedi 10 h =', await text(page, '#plResult'));
    await page.fill('#plDate', '2026-12-17');
    await page.fill('#plTime', '12:00');
    await page.dispatchEvent('#plTime', 'change');
    await page.waitForTimeout(200);
    console.log('C. créneaux jeudi 12 h =', await text(page, '#plSlots'), '| résultat =', await text(page, '#plResult'));
    await page.screenshot({ path: OUT + '116-suivi.png' });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#stCsv')]);
    const fs = require('fs');
    const p = await dl.path();
    console.log('C. CSV', dl.suggestedFilename(), '=', fs.readFileSync(p, 'utf8').split('\n').slice(0, 4).join(' // '));
    console.log('C. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }

  // ================= D. Assistant de premier lancement =================
  if (ONLY.includes('D')){
    const { page, errors } = await setup(browser, { settings:null });
    console.log('D. assistant ouvert au premier lancement =', await vis(page, '#wizard'), '|', await text(page, '#wizTitle'), await text(page, '#wizStep'));
    await page.screenshot({ path: OUT + '117-assistant-1.png' });
    let guard = 0;
    while (await vis(page, '#wizNext') && guard++ < 10){
      const t = await text(page, '#wizTitle');
      console.log('D. étape :', t, '|', (await text(page, '#wizBody')).slice(0, 160));
      if (/code/i.test(t)){
        const inputs = await page.$$('#wizBody input[type="password"], #wizBody input[inputmode="numeric"]');
        for (const i of inputs) await i.fill('4321');
      }
      if (/tableur/i.test(t)){ const i = await page.$('#wizBody input[type="url"], #wizBody input[type="text"]'); if (i) await i.fill(''); }
      if (guard === 3) await page.screenshot({ path: OUT + '118-assistant-diapos.png' });
      const nextVisible = await vis(page, '#wizNext');
      const isEnd = !(await page.evaluate(() => !document.getElementById('wizTv').hidden)) ? false : true;
      if (isEnd) break;
      if (nextVisible) await page.click('#wizNext');
      await page.waitForTimeout(250);
    }
    console.log('D. dernière étape =', await text(page, '#wizTitle'), '|', await text(page, '#wizBody'));
    await page.screenshot({ path: OUT + '119-assistant-fin.png' });
    await page.click('#wizNext');
    await page.waitForTimeout(600);
    console.log('D. assistant fermé =', !(await vis(page, '#wizard')), '| vignettes =', await thumbs(page), '| code =', await page.evaluate(() => !!localStorage.getItem('rosaTvLock')), '| fini =', await page.evaluate(() => localStorage.getItem('rosaTvWizardDone')));
    await page.reload();
    await page.waitForTimeout(1200);
    console.log('D. pas rouvert au rechargement =', !(await vis(page, '#wizard')), '| verrouillé =', await vis(page, '#lockModal'));
    console.log('D. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
