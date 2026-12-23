// Bus sans clé : horaires prévus (fichier de la branche donnees-bus), puis bascule temps réel.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/.sortie/';
const CORS = { 'access-control-allow-origin':'*' };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport:{ width:1600, height:900 }, timezoneId:'Europe/Paris', locale:'fr-FR' });
  const page = await ctx.newPage();
  const errors = [], calls = { prim:0, bus:0, vit:0 };
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/api.open-meteo.com/**', (r) => r.abort());
  await page.route('**/site.api.espn.com/**', (r) => r.abort());
  // bus.json réel généré depuis le GTFS IDFM ; on le décale pour qu'il couvre l'heure du test
  const bus = JSON.parse(fs.readFileSync(__dirname + '/../data/bus.json', 'utf8'));
  const SHIFT = process.env.SHIFT ? +process.env.SHIFT : 0;   // minutes
  bus.base -= SHIFT;
  let busStatus = +(process.env.BUS404 ? 404 : 200);
  await page.route('**/raw.githubusercontent.com/**', (r) => {
    const u = r.request().url();
    if (u.includes('/donnees-bus/')){ calls.bus++; return busStatus === 404 ? r.fulfill({ status:404, headers:CORS, body:'404: Not Found' }) : r.fulfill({ headers:CORS, json:bus }); }
    calls.vit++; r.fulfill({ headers:CORS, json:JSON.parse(fs.readFileSync(__dirname + '/../data/vitrine.json', 'utf8')) });
  });
  await page.route('**/data.iledefrance-mobilites.fr/**/arrets/records**', (r) => r.fulfill({ headers:CORS, json:{ total_count:2, results:[{ arrid:'3879', zdaid:'43750' }, { arrid:'3880', zdaid:'43750' }] } }));
  await page.route('**/data.education.gouv.fr/**', (r) => r.abort());
  await page.route('**/prim.iledefrance-mobilites.fr/**', (r) => {
    calls.prim++;
    if (r.request().headers().apikey !== 'TESTKEY') return r.fulfill({ status:401, headers:CORS, json:{ message:'Invalid key' } });
    const t = (min) => new Date(Date.now() + min * 60e3).toISOString();
    r.fulfill({ headers:CORS, json:{ Siri:{ ServiceDelivery:{ StopMonitoringDelivery:[{ MonitoredStopVisit:[
      { MonitoredVehicleJourney:{ LineRef:{ value:'STIF:Line::C01620:' }, DestinationName:[{ value:'TEMPS REEL' }], MonitoredCall:{ ExpectedDepartureTime:t(4) } } } ] }] } } } });
  });
  await page.goto('http://localhost:8765/vitrine.html');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); });
  // ancien arrêt enregistré sans « arrids » (comme avant cette version) + diapo bus seule
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('rosaTv2Settings') || '{}');
    s.bus = { key:'', stops:[{ zdaid:'43750', name:'Les Malines', town:'Lisses', lines:['4241','4244','4279'] }], lines:{} };
    s.sleep = Object.assign({}, s.sleep || {}, { on:false });
    localStorage.setItem('rosaTv2Settings', JSON.stringify(s));
  });
  await page.reload();
  await page.waitForTimeout(1500);
  await page.click('#settingsBtn');
  await page.click('[data-tab="show"]');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  await page.click('[data-special="bus"]');
  await page.waitForTimeout(6000);
  const text = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText : null; }, sel);
  console.log('arrêts réglages =', (await text('#busStops')).replace(/\n/g, ' / '));
  console.log('svc bus =', (await page.$$eval('#svcList > div', (ds) => ds.map((d) => d.textContent).filter((t) => /Bus/.test(t))))[0]);
  console.log('playlist =', (await page.evaluate(() => [...document.querySelectorAll('.pl-item, .playlist li, [data-id]')].map((e) => e.innerText).join(' ; ')) || '').replace(/\n+/g, ' / ').slice(0, 200));
  console.log('appels =', JSON.stringify(calls));
  // diffusion : la diapo bus doit s'afficher
  await page.keyboard.press('Escape');
  await page.click('#tvBtn').catch(() => {});
  await page.waitForTimeout(3500);
  console.log('diapo =', ((await text('.bus-slide')) || '(pas de diapo bus)').replace(/\n+/g, ' | ').slice(0, 600));
  await page.screenshot({ path: OUT + '70-bus-prevu.png' });
  // clé PRIM : bascule en temps réel
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('rosaTv2Settings')); return s.bus.stops[0].arrids; }).then((a) => console.log('arrids enregistrés =', JSON.stringify(a)));
  await page.keyboard.press('Escape');
  await page.click('#settingsBtn');
  await page.click('[data-tab="show"]');
  await page.click('.bus-live summary');
  await page.fill('#busKey', 'BADKEY');
  await page.dispatchEvent('#busKey', 'change');
  await page.waitForTimeout(2500);
  console.log('mauvaise clé : svc =', (await page.$$eval('#svcList > div', (ds) => ds.map((d) => d.textContent).filter((t) => /Bus/.test(t))))[0], '| prim =', calls.prim);
  await page.fill('#busKey', 'TESTKEY');
  await page.dispatchEvent('#busKey', 'change');
  await page.waitForTimeout(2500);
  console.log('bonne clé : svc =', (await page.$$eval('#svcList > div', (ds) => ds.map((d) => d.textContent).filter((t) => /Bus/.test(t))))[0]);
  await page.screenshot({ path: OUT + '71-bus-reglages.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(16000);
  console.log('diapo 2 =', ((await text('.bus-slide')) || '(pas de diapo bus)').replace(/\n+/g, ' | ').slice(0, 300));
  console.log('appels =', JSON.stringify(calls));
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
