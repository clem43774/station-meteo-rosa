// Test : météo détaillée (Open-Meteo simulé : quota épuisé dans ce conteneur),
// Ligue 1 avec la VRAIE API ESPN, anniversaires, état des services, cache.
const { chromium } = require('playwright');
const OUT = __dirname + '/.sortie/';
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function parisNow(){ return new Date(new Date().toLocaleString('en-US', { timeZone:'Europe/Paris' })); }
function wxMock(){
  const now = parisNow();
  const days = [], time = [];
  for (let i = 0; i < 6; i++){ const d = new Date(now); d.setDate(d.getDate() + i); days.push(iso(d)); }
  days.forEach((d) => { for (let h = 0; h < 24; h++) time.push(d + 'T' + pad(h) + ':00'); });
  return {
    current:{ temperature_2m:6.3, apparent_temperature:3.1, weather_code:61, wind_speed_10m:22, wind_gusts_10m:48, relative_humidity_2m:88, is_day:0 },
    hourly:{ time, temperature_2m: time.map((_, i) => +(5 + Math.sin(i / 4) * 3).toFixed(1)), weather_code: time.map((_, i) => [61, 3, 2, 0, 80, 1][i % 6]),
      precipitation_probability: time.map((_, i) => (i * 13) % 100), is_day: time.map((t) => { const h = +t.slice(11, 13); return h >= 9 && h < 17 ? 1 : 0; }) },
    daily:{ time:days, weather_code:[61, 3, 2, 80, 0, 71], temperature_2m_max:[8.2, 9, 7, 10, 6, 2], temperature_2m_min:[3, 4, 1, 5, -1, -3],
      precipitation_sum:[4.2, 0, 0.3, 6, 0, 1], precipitation_probability_max:[90, 20, 35, 70, 5, 60], uv_index_max:[0.8, 1.1, 1.2, 0.9, 1.5, 1],
      wind_gusts_10m_max:[85, 40, 30, 55, 20, 25], snowfall_sum:[0, 0, 0, 0, 0, 2.5],
      sunrise: days.map((d) => d + 'T08:39'), sunset: days.map((d) => d + 'T16:54') }
  };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport:{ width:1600, height:900 }, timezoneId:'Europe/Paris', locale:'fr-FR' });
  const page = await ctx.newPage();
  await ctx.addInitScript(() => { try{ localStorage.setItem('rosaTvWizardDone', '1'); }catch(e){} });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  let wxCalls = 0, espnCalls = [];
  await page.route('**/api.open-meteo.com/**', (r) => { wxCalls++; r.fulfill({ json: wxMock() }); });
  await page.route('**/data.iledefrance.fr/**', (r) => r.fulfill({ json:{ records:[{ fields:{ dep:'75', couleur:'Orange', phenomene:'orages' } }] } }));
  const fs = require('fs'); const DIR = __dirname + '/fichiers/espn/';
  await page.route('**/site.api.espn.com/**', (r) => { const u = r.request().url(); const m = u.match(/dates=(\d{8})/);
    const f = u.includes('/standings') ? 'standings.json' : m ? 'sb-' + m[1] + '.json' : 'scoreboard.json';
    r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, body: fs.existsSync(DIR + f) ? fs.readFileSync(DIR + f) : '{"events":[]}', contentType:'application/json' }); });
  page.on('request', (rq) => { if (rq.url().includes('espn.com/apis')) espnCalls.push(rq.url().replace(/^.*fra\.1\//, '')); });

  await page.goto('http://localhost:8765/vitrine.html');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); });
  await page.reload();
  await page.waitForTimeout(1500);
  console.log('barre météo =', await page.textContent('#wxValue'), '| alerte =', await page.isVisible('#alertCard') ? await page.textContent('#alertText') : '(aucune)');

  // ---- Diapos automatiques ----
  await page.click('#settingsBtn');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  for (const t of ['weather', 'ligue1', 'birthday']) await page.click('[data-special="' + t + '"]');
  await page.waitForTimeout(6000);
  console.log('boutons =', await page.$$eval('[data-special]', (bs) => bs.map((b) => b.dataset.special + ':' + b.textContent).join(' ')));
  console.log('services =\n  ' + (await page.$$eval('#svcList > div', (ds) => ds.map((d) => d.textContent))).join('\n  '));
  console.log('appels ESPN =', espnCalls.join(' | '));
  await page.screenshot({ path: OUT + '20-services.png' });

  // ---- Anniversaires ----
  await page.click('[data-tab="birthday"]');
  const now = parisNow();
  await page.fill('#bdName', 'Léa M.');
  await page.fill('#bdClass', '4eB');
  await page.selectOption('#bdDay', String(now.getDate()));
  await page.selectOption('#bdMonth', String(now.getMonth() + 1));
  await page.press('#bdName', 'Enter');
  await page.waitForTimeout(300);
  const dd = pad(now.getDate()) + '/' + pad(now.getMonth() + 1);
  const sat = new Date(now); sat.setDate(sat.getDate() - ((sat.getDay() + 1) % 7)); // samedi précédent
  const sun = new Date(sat); sun.setDate(sun.getDate() + 1);
  await page.fill('#bdPaste', [
    'Nom;Classe;Date de naissance',
    'Hugo B.;6eA;' + dd + '/2013',
    '"Dupont, Inès";3eC;' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()),
    'Yanis K.\t5e2\t' + pad(sat.getDate()) + '/' + pad(sat.getMonth() + 1) + '/2012',
    'Sarah T. , 6-2 , ' + pad(sun.getDate()) + '/' + pad(sun.getMonth() + 1),
    'Chloé P. ; 4eA ; 29/02/2012',
    'ligne sans date',
    'Tom R. ; 3eB ; 31/02/2011',
    'Hugo B.;6eA;' + dd + '/2013'
  ].join('\n'));
  await page.click('#bdImport');
  await page.waitForTimeout(300);
  console.log('toast import =', await page.textContent('.toast:last-child span'));
  console.log('nombre =', await page.textContent('#bdCount'), '|', await page.textContent('#bdNext'));
  console.log('liste =', await page.$$eval('.bd-item', (it) => it.slice(0, 8).map((i) => i.textContent.replace('✕', '')).join(' | ')));
  await page.fill('#bdSearch', 'ines');
  console.log('recherche « ines » =', await page.$$eval('.bd-item .nm', (n) => n.map((x) => x.textContent).join(',')));
  await page.fill('#bdSearch', '');
  await page.screenshot({ path: OUT + '21-anniv-editeur.png' });
  console.log('thumbs =', await page.$$eval('.thumb', (ts) => ts.map((t) => t.title.split('\n')[0]).join(' | ')));

  // week-end affiché le lundi
  await page.click('[data-tab="screen"]');
  await page.selectOption('[data-bind="w.birthday.weekend"]', 'monday');
  await page.click('#drawerClose');
  await page.waitForTimeout(1200);
  console.log('encadré anniv =', await page.isVisible('#birthdayCard'), await page.textContent('#birthdayName'), '/', await page.textContent('#birthdaySub'));
  console.log('alerte =', await page.isVisible('#alertCard') ? await page.textContent('#alertText') : '(aucune)');
  await page.screenshot({ path: OUT + '22-ecran.png' });

  // ---- Diapos en mode TV 1920x1080 ----
  await page.setViewportSize({ width:1920, height:1080 });
  await page.keyboard.press('t');
  await page.waitForTimeout(800);
  for (let k = 0; k < 3; k++){
    const name = await page.evaluate(() => document.getElementById('frame').dataset.slide);
    await page.screenshot({ path: OUT + '23-tv-' + name + '.png' });
    console.log('diapo', name, '| encadré anniv visible =', await page.isVisible('#birthdayCard'));
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1000);
  }

  // ---- Rechargement : données en cache, sans réseau météo ----
  await page.unroute('**/api.open-meteo.com/**');
  await page.route('**/api.open-meteo.com/**', (r) => { wxCalls++; r.abort(); });
  const before = wxCalls;
  await page.reload();
  await page.waitForTimeout(2000);
  console.log('après rechargement : météo =', await page.textContent('#wxValue'), '| appels météo =', wxCalls - before, '| diapo =', await page.evaluate(() => document.getElementById('frame').dataset.slide));
  console.log('erreurs =', errors.length ? errors : 'aucune');
  await browser.close();
})();
