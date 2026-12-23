// Corrections du tour 7 : clavier sous l'assistant, urgence oubliée dans le tableur, heures, scores, conseils du samedi, décor en veille.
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

  // 1. Assistant : clavier bloqué dessous, Échap, bouton de restauration
  {
    const { page, errors } = await setup(browser, { settings:null });
    console.log('1. assistant ouvert =', await vis(page, '#wizard'), '| focus =', await page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.className)));
    await page.keyboard.press('t');
    await page.keyboard.press(' ');
    await page.waitForTimeout(300);
    console.log('1. après T et Espace : diffusion =', await page.evaluate(() => document.body.classList.contains('tv')), '| lecture =', await page.evaluate(() => document.querySelector('[data-cmd="play"]').textContent), '| assistant =', await vis(page, '#wizard'));
    console.log('1. bouton restaurer =', await text(page, '#wizBody .btn'));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    console.log('1. Échap : assistant fermé =', !(await vis(page, '#wizard')));
    console.log('1. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }

  // 2. Urgence du tableur : heure de fin seule, ligne oubliée, 12 h maximum
  {
    let csv = 'Message d\'urgence,Titre,Type,Jusqu\'à\nExercice incendie,,exercice,10:30:00\n';
    const SHEETS = () => ({ _first:'Message,Du,Au\nBonjour,,\n', 'Flash info':'Message,Du,Au\nBonjour,,\n', 'Urgence':csv });
    const { page, errors } = await setup(browser, { time:'2026-12-17T10:00:00+01:00', sheets:SHEETS });
    await page.click('#settingsBtn');
    await page.click('[data-tab="sheet"]');
    await page.fill('#sheetUrl', URL_SHEET);
    await page.click('#sheetLoad');
    await page.waitForTimeout(1500);
    await page.click('[data-tab="show"]');
    console.log('2. 10 h 00 : affichée =', await vis(page, '#urgent'), '| état =', await text(page, '#urgState'));
    await page.click('#drawerClose');
    await page.clock.fastForward(32 * 60e3); await page.clock.runFor(65e3); await page.waitForTimeout(500);
    console.log('2. 10 h 33 : affichée =', await vis(page, '#urgent'));
    await page.clock.fastForward(23.5 * 3600e3); await page.clock.runFor(65e3); await page.waitForTimeout(500);
    console.log('2. lendemain 10 h, ligne oubliée : affichée =', await vis(page, '#urgent'));
    csv = 'Message d\'urgence,Titre,Type,Jusqu\'à\nConfinement,,abri,\n';
    await page.clock.runFor(65e3); await page.waitForTimeout(800);
    console.log('2. ligne sans heure de fin : affichée =', await vis(page, '#urgent'));
    await page.click('#settingsBtn'); await page.click('[data-tab="show"]');
    console.log('2. état =', await text(page, '#urgState'));
    await page.click('#drawerClose');
    await page.reload(); await page.waitForTimeout(1500);
    console.log('2. après rechargement : affichée =', await vis(page, '#urgent'), '| heure =', await text(page, '.urg-time'));
    await page.clock.fastForward(12 * 3600e3); await page.clock.runFor(65e3); await page.waitForTimeout(800);
    console.log('2. 12 h plus tard : affichée =', await vis(page, '#urgent'));
    csv = 'Message d\'urgence,Titre,Type,Jusqu\'à\n';
    await page.clock.runFor(65e3); await page.waitForTimeout(500);
    csv = 'Message d\'urgence,Titre,Type,Jusqu\'à\nConfinement,,abri,\n';
    await page.clock.runFor(65e3); await page.waitForTimeout(800);
    console.log('2. ligne effacée puis réécrite : affichée =', await vis(page, '#urgent'));
    console.log('2. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }

  // 3-5. Heures « 14:00:00 », scores « 1,250 », conseils météo le samedi
  {
    const SHEETS = {
      _first: 'Message,Du,Au\nBonjour,,\n',
      'Vie scolaire': 'Date,Heure,Classe,Information,Salle\n17/12/2026,14:00:00,4eA,Cours déplacé,B12\n17/12/2026,8:30,5eB,Pas de SVT,\n19/12/2026,10:00:00,6eA,Samedi,\n',
      'Scores': 'Concours,Équipe,Points,Détail\nDéfi,A,"1,250",\nDéfi,B,"12,5",\nDéfi,C,"1 100",\n'
    };
    const { page, errors } = await setup(browser, { time:'2026-12-17T09:30:00+01:00', weather:'2026-12-17', sheets:() => SHEETS });
    await page.click('#settingsBtn');
    await page.click('[data-tab="sheet"]');
    await page.fill('#sheetUrl', URL_SHEET);
    await page.click('#sheetLoad');
    await page.waitForTimeout(2000);
    await page.click('[data-tab="show"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="viesco"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="scores"]');
    await page.click('#drawerClose');
    await page.click('.thumb:nth-child(1)'); await page.waitForTimeout(1200);
    console.log('3. vie scolaire =', await text(page, '.media .layer.show .vs-list'));
    const tk = await page.evaluate(() => [...document.querySelectorAll('#tickerInner .ticker-copy:first-child span')].map((s) => s.textContent).join(' ◆ '));
    console.log('3/5. bandeau jeudi =', tk);
    await page.click('.thumb:nth-child(2)'); await page.waitForTimeout(1500);
    console.log('4. scores =', await text(page, '.media .layer.show .page.on .sc-list'));
    console.log('3. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
    const s2 = await setup(browser, { time:'2026-12-19T09:30:00+01:00', weather:'2026-12-19', sheets:() => SHEETS });
    await s2.page.waitForTimeout(1500);
    const tk2 = await s2.page.evaluate(() => [...document.querySelectorAll('#tickerInner .ticker-copy:first-child span')].map((s) => s.textContent).join(' ◆ '));
    console.log('5. bandeau samedi =', tk2);
    // 6. décor masqué en veille
    await s2.page.evaluate(() => { const c = JSON.parse(localStorage.getItem('rosaTv2Settings')); c.sleep = { on:true }; localStorage.setItem('rosaTv2Settings', JSON.stringify(c)); });
    await s2.page.reload(); await s2.page.waitForTimeout(1000);
    await s2.page.keyboard.press('t'); await s2.page.clock.runFor(65e3); await s2.page.waitForTimeout(500);
    console.log('6. samedi en diffusion : veille =', await vis(s2.page, '#sleepScreen'), '| décor affiché =', await s2.page.evaluate(() => getComputedStyle(document.getElementById('decor')).display));
    console.log('5. ERRORS:', s2.errors.length ? s2.errors : 'none');
    await s2.page.context().close();
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
