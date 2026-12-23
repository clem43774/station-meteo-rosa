// Ligue 1 avec les VRAIES réponses ESPN (récupérées par curl) + scénario de match en direct.
const { chromium } = require('playwright');
const fs = require('fs');
const DIR = __dirname + '/fichiers/espn/';
const OUT = __dirname + '/.sortie/';
const J = (f) => JSON.parse(fs.readFileSync(DIR + f, 'utf8'));
const CORS = { 'access-control-allow-origin':'*' };
const pad = (n) => String(n).padStart(2, '0');
function parisNow(){ return new Date(new Date().toLocaleString('en-US', { timeZone:'Europe/Paris' })); }

async function setup(browser, espnHandler){
  const ctx = await browser.newContext({ viewport:{ width:1920, height:1080 }, timezoneId:'Europe/Paris', locale:'fr-FR' });
  const page = await ctx.newPage();
  await ctx.addInitScript(() => { try{ localStorage.setItem('rosaTvWizardDone', '1'); }catch(e){} });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/api.open-meteo.com/**', (r) => r.abort());
  await page.route('**/data.iledefrance.fr/**', (r) => r.abort());
  await page.route('**/a.espncdn.com/**', (r) => r.fulfill({ contentType:'image/svg+xml', body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5" fill="#ccc"/></svg>' }));
  const calls = [];
  await page.route('**/site.api.espn.com/**', (r) => { const u = r.request().url(); calls.push(u.replace(/^.*fra\.1\//, '')); return espnHandler(r, u); });
  await page.goto('http://localhost:8765/vitrine.html');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); });
  await page.reload();
  await page.waitForTimeout(800);
  await page.click('#settingsBtn');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  await page.click('[data-special="ligue1"]');
  await page.click('#drawerClose');
  await page.keyboard.press('t');
  await page.waitForTimeout(2500);
  return { page, errors, calls, ctx };
}

(async () => {
  const browser = await chromium.launch();

  // ---------- 1) données réelles ----------
  const a = await setup(browser, (r, u) => {
    if (u.includes('/standings')) return r.fulfill({ headers:CORS, json:J('standings.json') });
    const m = u.match(/dates=(\d{8})/);
    const f = m ? 'sb-' + m[1] + '.json' : 'scoreboard.json';
    if (!fs.existsSync(DIR + f)) return r.fulfill({ headers:CORS, json:{ events:[] } });
    return r.fulfill({ headers:CORS, json:J(f) });
  });
  console.log('appels =', a.calls.join(' | '));
  console.log('titre =', await a.page.textContent('.l1-title'), '|', await a.page.textContent('.l1-updated'));
  console.log('sections =', await a.page.$$eval('.l1-sec-title', (n) => n.map((x) => x.textContent).join(' / ')));
  console.log('top3 =', await a.page.$$eval('.l1-row:not(.hdr)', (rs) => rs.slice(0, 3).map((r) => r.innerText.replace(/\n/g, ' ')).join(' | ')));
  console.log('légende =', await a.page.textContent('.l1-legend'));
  console.log('matchs =', await a.page.$$eval('.l1-match', (rs) => rs.slice(0, 3).concat(rs.slice(9, 11)).map((r) => r.innerText.replace(/\n/g, ' ')).join(' | ')));
  const over = await a.page.evaluate(() => { const s = document.querySelector('.l1-slide'); const r = s.getBoundingClientRect(); return [...s.querySelectorAll('.l1-row,.l1-match,.l1-legend')].filter((e) => { const b = e.getBoundingClientRect(); return b.bottom > r.bottom + 1 || b.height < 8; }).length; });
  console.log('lignes coupées/écrasées =', over);
  await a.page.screenshot({ path: OUT + '30-ligue1-reel.png' });
  console.log('erreurs =', a.errors.length ? a.errors : 'aucune');
  await a.ctx.close();

  // ---------- 2) match en direct aujourd'hui ----------
  const now = parisNow();
  const todayIso = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  const kick = new Date(Date.now() - 67 * 60e3).toISOString().replace(/:\d\d\.\d+Z$/, 'Z');
  let liveState = 'in', liveCalls = 0;
  const base = J('sb-20261212.json');
  const liveSb = () => {
    const d = JSON.parse(JSON.stringify(base));
    d.leagues[0].calendar = [todayIso + 'T08:00Z', '2027-01-02T08:00Z', '2027-01-03T08:00Z'];
    d.events = d.events.slice(0, 2).map((e, i) => {
      e.id = 'live' + i;
      e.date = i === 0 ? kick : todayIso + 'T22:30Z';
      const st = i === 0 ? liveState : 'pre';
      e.status = { displayClock: "67'", type:{ state:st, name: st === 'in' ? 'STATUS_SECOND_HALF' : st === 'post' ? 'STATUS_FULL_TIME' : 'STATUS_SCHEDULED' } };
      e.competitions[0].status = e.status;
      e.competitions[0].competitors.forEach((c, k) => { c.score = st === 'pre' ? '0' : String(k === 0 ? 2 : 1); });
      return e;
    });
    return d;
  };
  const b = await setup(browser, (r, u) => {
    if (u.includes('/standings')) return r.fulfill({ headers:CORS, json:J('standings.json') });
    if (u.includes('dates=' + todayIso.replace(/-/g, ''))){ liveCalls++; return r.fulfill({ headers:CORS, json:liveSb() }); }
    const m = u.match(/dates=(\d{8})/);
    if (m && fs.existsSync(DIR + 'sb-' + m[1] + '.json')) return r.fulfill({ headers:CORS, json:J('sb-' + m[1] + '.json') });
    return r.fulfill({ headers:CORS, json: m ? { events:[] } : liveSb() });
  });
  console.log('[direct] sections =', await b.page.$$eval('.l1-sec-title', (n) => n.map((x) => x.textContent).join(' / ')));
  console.log('[direct] en-tête =', await b.page.textContent('.l1-updated'));
  console.log('[direct] matchs =', await b.page.$$eval('.l1-match', (rs) => rs.slice(0, 2).map((r) => r.innerText.replace(/\n/g, ' ')).join(' | ')));
  await b.page.screenshot({ path: OUT + '31-ligue1-direct.png' });
  const c0 = liveCalls;
  liveState = 'post';
  await b.page.waitForTimeout(65000);
  console.log('[direct] rafraîchissements du jour en 65 s =', liveCalls - c0, '| appels =', b.calls.slice(-3).join(' | '));
  console.log('[direct] après fin du match =', await b.page.$$eval('.l1-match', (rs) => rs.slice(0, 1).map((r) => r.innerText.replace(/\n/g, ' ')).join(' | ')));
  console.log('erreurs =', b.errors.length ? b.errors : 'aucune');
  await browser.close();
})();
