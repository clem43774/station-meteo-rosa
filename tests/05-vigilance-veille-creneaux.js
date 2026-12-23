// Vigilance (fichier du dépôt), compte à rebours, bus, veille, créneaux.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/.sortie/';
const pad = (n) => String(n).padStart(2, '0');
const paris = () => new Date(new Date().toLocaleString('en-US', { timeZone:'Europe/Paris' }));
const hm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
const CORS = { 'access-control-allow-origin':'*' };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport:{ width:1600, height:900 }, timezoneId:'Europe/Paris', locale:'fr-FR' });
  const page = await ctx.newPage();
  await ctx.addInitScript(() => { try{ localStorage.setItem('rosaTvWizardDone', '1'); }catch(e){} });
  const errors = [], calls = { prim:0, edu:0, idfm:0, gh:0 };
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/api.open-meteo.com/**', (r) => r.abort());
  await page.route('**/site.api.espn.com/**', (r) => r.abort());
  // fichier publié par la tâche GitHub : celui du dépôt + une vigilance orange en cours
  const data = JSON.parse(fs.readFileSync(__dirname + '/../data/vitrine.json', 'utf8'));
  const now = Date.now();
  data.genere = new Date(now - 3600e3).toISOString();
  data.vigilance.periodes = [
    { type:1, phenomene:'Vent violent', niveau:'orange', debut:new Date(now - 2 * 3600e3).toISOString(), fin:new Date(now + 10 * 3600e3).toISOString() },
    { type:2, phenomene:'Neige-verglas', niveau:'orange', debut:new Date(now + 5 * 3600e3).toISOString(), fin:new Date(now + 20 * 3600e3).toISOString() },
    { type:3, phenomene:'Orages', niveau:'jaune', debut:new Date(now - 3600e3).toISOString(), fin:new Date(now + 3600e3).toISOString() }
  ];
  await page.route('**/raw.githubusercontent.com/**', (r) => { calls.gh++; r.fulfill({ headers:CORS, json:data }); });
  page.on('request', (rq) => { const u = rq.url(); if (u.includes('education.gouv')) calls.edu++; if (u.includes('data.iledefrance-mobilites')) calls.idfm++; });
  // PRIM (temps réel) : réponse au format SIRI Lite documenté par IDFM
  await page.route('**/prim.iledefrance-mobilites.fr/**', (r) => {
    calls.prim++;
    if (r.request().headers().apikey !== 'TESTKEY') return r.fulfill({ status:401, headers:CORS, json:{ message:'Invalid key' } });
    const t = (min) => new Date(Date.now() + min * 60e3).toISOString();
    const visit = (line, dest, min, status) => ({ MonitoringRef:{ value:'STIF:StopPoint:Q:3879:' }, MonitoredVehicleJourney:{
      LineRef:{ value:'STIF:Line::' + line + ':' }, DirectionName:[{ value:dest }], DestinationName:[{ value:dest }],
      MonitoredCall:{ StopPointName:[{ value:'Les Malines' }], ExpectedDepartureTime:t(min), ExpectedArrivalTime:t(min), DepartureStatus: status || 'onTime' } } });
    r.fulfill({ headers:CORS, json:{ Siri:{ ServiceDelivery:{ ResponseTimestamp:new Date().toISOString(), StopMonitoringDelivery:[{ MonitoredStopVisit:[
      visit('C01620', "Gare d'Évry-Courcouronnes", 2), visit('C01620', "Gare d'Évry-Courcouronnes", 17), visit('C01624', 'Corbeil-Essonnes', 6),
      visit('C01624', 'Corbeil-Essonnes', 26), visit('C02739', 'Lisses - Mairie', 0.5), visit('C02739', 'Lisses - Mairie', 75), visit('C01620', 'Villabé', 9, 'cancelled')
    ] }] } } } });
  });

  await page.goto('http://localhost:8765/vitrine.html');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); });
  await page.reload();
  await page.waitForTimeout(4000);
  const text = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent : null; }, sel);
  console.log('alerte =', await page.isVisible('#alertCard') ? await text('#alertText') : '(aucune)');
  await page.waitForTimeout(6500);
  console.log('alerte 2 =', await text('#alertText'));
  console.log('bandeau =', (await text('.ticker-copy') || '(vide)').slice(0, 160));
  console.log('appels =', JSON.stringify(calls));

  // ---- services ----
  await page.click('#settingsBtn');
  console.log('services =\n  ' + (await page.$$eval('#svcList > div', (ds) => ds.map((d) => d.textContent))).join('\n  '));

  // ---- compte à rebours : événement brevet ----
  await page.click('[data-tab="flash"]');
  console.log('cdNow =', await text('#cdNow'));
  await page.click('#cdAdd');
  await page.fill('#cdEvents input[type=text]', 'Brevet des collèges');
  await page.fill('#cdEvents input[type=date]', '2027-06-24');
  await page.dispatchEvent('#cdEvents input[type=date]', 'change');
  await page.waitForTimeout(700);
  console.log('bandeau 2 =', (await text('.ticker-copy') || '').slice(0, 220));
  await page.screenshot({ path: OUT + '40-flash-cd.png' });

  // ---- bus : clé, recherche réelle d'arrêt (open data IDFM) ----
  await page.click('[data-tab="show"]');
  await page.click('.bus-live summary');
  await page.fill('#busKey', 'TESTKEY');
  await page.dispatchEvent('#busKey', 'change');
  await page.fill('#busQuery', 'Lisses');
  await page.click('#busSearch');
  await page.waitForSelector('#busResults button', { timeout:20000 }).catch(() => {});
  console.log('résultats arrêts =', await page.$$eval('#busResults button', (b) => b.length + ' : ' + b.slice(0, 4).map((x) => x.textContent).join(' | ')));
  const malines = await page.$('#busResults button:has-text("Les Malines")');
  if (malines) await malines.click();
  await page.waitForTimeout(4000);
  console.log('arrêts choisis =', await page.$$eval('#busStops .bd-item', (r) => r.map((x) => x.textContent.replace('✕', '')).join(' | ')));
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  for (const t of ['countdown', 'bus']) await page.click('[data-special="' + t + '"]');
  await page.waitForTimeout(2500);
  console.log('lignes connues =', await page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('rosaTv2Settings')).bus.lines).map(([k, v]) => k + '=' + v.n + ' ' + v.c).join(', ')));
  console.log('vignettes =', await page.$$eval('.thumb', (ts) => ts.map((t) => t.title.split('\n')[0]).join(' | ')));
  await page.screenshot({ path: OUT + '41-reglages-bus.png' });

  // ---- diapos en TV ----
  await page.click('#drawerClose');
  await page.setViewportSize({ width:1920, height:1080 });
  await page.keyboard.press('t');
  await page.waitForTimeout(1200);
  for (let k = 0; k < 2; k++){
    const name = await page.evaluate(() => document.getElementById('frame').dataset.slide);
    await page.screenshot({ path: OUT + '42-tv-' + name + '.png' });
    console.log('diapo', name, '=', (await text('.layer.show .slide-html') || '').replace(/\s+/g, ' ').slice(0, 200));
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1200);
  }
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width:1600, height:900 });

  // ---- créneau exclusif en cours : seule la diapo bus passe ----
  const p = paris();
  const from = hm(new Date(p.getTime() - 60e3)), to = hm(new Date(p.getTime() + 30 * 60e3));
  await page.click('#settingsBtn');
  await page.click('[data-tab="hours"]');
  await page.click('#slotAdd');
  const last = '#slotList .slot-row:last-child';
  await page.fill(last + ' input[type=text]', 'Test midi');
  await page.dispatchEvent(last + ' input[type=text]', 'change');
  await page.fill(last + ' input[type=time] >> nth=0', from);
  await page.dispatchEvent(last + ' input[type=time] >> nth=0', 'change');
  await page.fill(last + ' input[type=time] >> nth=1', to);
  await page.dispatchEvent(last + ' input[type=time] >> nth=1', 'change');
  await page.check(last + ' .slot-ex input');
  await page.waitForTimeout(300);
  console.log('créneau en cours =', await text('#slotNow'));
  await page.dblclick('.thumb[title^="Prochains bus"]');
  await page.check('#itemSlots label:has-text("Test midi") input');
  await page.click('#itemOk');
  await page.waitForTimeout(800);
  console.log('vignettes (exclusif) =', await page.$$eval('.thumb', (ts) => ts.map((t) => t.title.split('\n')[0]).join(' | ')));
  console.log('diapo affichée =', await page.evaluate(() => document.getElementById('frame').dataset.slide));
  await page.screenshot({ path: OUT + '43-horaires.png' });

  // ---- veille : extinction à 06:00 → la TV doit être en veille au démarrage ----
  await page.fill('[data-bind="sleep.end"]', '06:00');
  await page.dispatchEvent('[data-bind="sleep.end"]', 'change');
  await page.fill('[data-bind="sleep.wedEnd"]', '06:00');
  await page.dispatchEvent('[data-bind="sleep.wedEnd"]', 'change');
  await page.waitForTimeout(400);
  console.log('info veille =', await text('#sleepInfo'));
  const primBefore = calls.prim;
  await page.goto('http://localhost:8765/vitrine.html?tv');
  await page.waitForTimeout(3000);
  console.log('au démarrage ?tv : body.sleeping =', await page.evaluate(() => document.body.classList.contains('sleeping')), '| texte =', await text('#sleepText'));
  await page.screenshot({ path: OUT + '44-veille.png' });
  await page.keyboard.press('a');
  await page.waitForTimeout(800);
  console.log('après une touche : sleeping =', await page.evaluate(() => document.body.classList.contains('sleeping')), '| toast =', await text('.toast span'));
  console.log('requêtes PRIM pendant la veille =', calls.prim - primBefore);
  console.log('erreurs =', errors.length ? errors : 'aucune');
  await browser.close();
})();
