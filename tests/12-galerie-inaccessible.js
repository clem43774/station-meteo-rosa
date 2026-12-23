// Galerie dont toutes les images sont cassées, en lecture : elle doit être sautée sans bloquer.
const { chromium } = require('playwright');
const M = __dirname + '/fichiers/';
const CORS = { 'access-control-allow-origin':'*', 'content-type':'text/csv; charset=utf-8' };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport:{ width:1400, height:850 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const h of ['api.open-meteo.com', 'site.api.espn.com', 'data.education.gouv.fr', 'data.iledefrance-mobilites.fr', 'raw.githubusercontent.com']) await page.route('**/' + h + '/**', (r) => r.abort());
  await page.route('**/img.example/**', (r) => r.fulfill({ status:404, body:'' }));
  await page.route('**/docs.google.com/spreadsheets/d/**', (r) => {
    const name = new URL(r.request().url()).searchParams.get('sheet');
    r.fulfill({ headers:CORS, body: name === 'Galerie' ? 'Image,Légende\nhttps://img.example/a.jpg,A\nhttps://img.example/b.jpg,B\n' : 'Message\nBonjour\n' });
  });
  await page.goto('http://localhost:8765/vitrine.html');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); localStorage.setItem('rosaTv2Settings', JSON.stringify({ sleep:{ on:false }, autoPlay:false, defaultDuration:2, sheet:{ url:'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit' } })); });
  await page.reload();
  await page.waitForTimeout(1500);
  await page.setInputFiles('#fileInput', [M + 'photo1.jpg']);
  await page.waitForTimeout(500);
  await page.click('#settingsBtn'); await page.click('[data-tab="show"]');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  await page.click('[data-special="gallery"]');
  await page.click('#drawerClose');
  console.log('avant : vignettes =', await page.$$eval('.thumb', (t) => t.map((x) => x.querySelector('.thumb-name').textContent + (x.querySelector('.thumb-flag') ? ' (' + x.querySelector('.thumb-flag').textContent + ')' : '')).join(' | ')));
  await page.click('.thumb:nth-child(1)');
  await page.keyboard.press(' ');
  const seen = [];
  for (let i = 0; i < 12; i++){ await page.waitForTimeout(700); seen.push(await page.evaluate(() => document.querySelector('.frame').dataset.slide + ':' + document.getElementById('nowCount').textContent)); }
  console.log('diapos vues :', [...new Set(seen)].join(' , '));
  console.log('après : vignettes =', await page.$$eval('.thumb', (t) => t.map((x) => x.querySelector('.thumb-name').textContent + (x.querySelector('.thumb-flag') ? ' (' + x.querySelector('.thumb-flag').textContent + ')' : '')).join(' | ')));
  console.log('message d\'erreur affiché à l\'écran ?', await page.evaluate(() => !!document.querySelector('.media .layer.show .gal-msg')));
  console.log('ERREURS :', errors.length ? errors : 'aucune');
  await browser.close();
})();
