// Affiches + tableur partagé (Google Sheets simulé) + agenda.
const { chromium } = require('playwright');
const OUT = __dirname + '/.sortie/';
const CORS = { 'access-control-allow-origin':'*', 'content-type':'text/csv; charset=utf-8' };
const pad = (n) => String(n).padStart(2, '0');
const fr = (d) => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport:{ width:1600, height:900 }, timezoneId:'Europe/Paris', locale:'fr-FR' });
  const page = await ctx.newPage();
  const errors = [], gviz = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|CORS/.test(m.text())) errors.push('console: ' + m.text()); });
  for (const h of ['api.open-meteo.com', 'site.api.espn.com', 'data.education.gouv.fr', 'data.iledefrance-mobilites.fr', 'raw.githubusercontent.com']) await page.route('**/' + h + '/**', (r) => r.abort());
  const now = new Date(), tom = new Date(Date.now() + 86400e3);
  const hm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const later = new Date(Date.now() + 2 * 3600e3), before = new Date(Date.now() - 3 * 3600e3);
  const SHEETS = {
    'Flash info': 'Message,Du,Au\n"Message du tableur, actif",,\nMessage expiré,01/12/2026,10/12/2026\nMessage futur,01/01/2027,\n',
    'Menus': 'Date,Entrée,Plat,Accompagnement,Fromage,Dessert\n' + fr(now) + ',Salade tableur,Plat tableur,Haricots,Yaourt,Pomme\n' + fr(tom) + ',,Pâtes,,,\n',
    'Anniversaire': 'Prénom,Nom,Classe,Date de naissance\nZoé,T.,5eC,' + pad(now.getDate()) + '/' + pad(now.getMonth() + 1) + '/2014\n',
    'Agenda': 'Date,Heure,Fin,Événement,Lieu\n' + fr(now) + ',' + hm(later) + ',,Conseil de classe 3e B,Salle 12\n' + fr(now) + ',' + hm(before) + ',,Réunion passée,\n' + fr(tom) + ',,,Sortie au musée (5e),Louvre\n'
  };
  await page.route('**/docs.google.com/spreadsheets/d/**', (r) => {
    const u = new URL(r.request().url());
    const name = u.searchParams.get('sheet');
    gviz.push(name);
    r.fulfill({ headers:CORS, body: SHEETS[name] || SHEETS['Flash info'] });   // Google renvoie le 1er onglet si le nom n'existe pas
  });
  await page.goto('http://localhost:8765/vitrine.html');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); });
  await page.evaluate(() => { localStorage.setItem('rosaTv2Settings', JSON.stringify({ sleep:{ on:false }, autoPlay:false })); });
  await page.reload();
  await page.waitForTimeout(1200);
  const text = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText : null; }, sel);

  // ---------- 1. affiche ----------
  await page.click('#posterBtn');
  await page.fill('#pTitle', 'Portes ouvertes');
  await page.fill('#pText', 'Venez découvrir le collège,\nses classes et ses projets !');
  await page.fill('#pFoot', 'Samedi 16 janvier · 9 h – 12 h');
  await page.fill('#pEmoji', '🎉');
  await page.click('#pThemes .swatch:nth-child(2)');
  await page.setInputFiles('#pImgInput', __dirname + '/fichiers/photo-test.jpg');
  await page.waitForTimeout(800);
  console.log('disposition visible =', await page.isVisible('#pLayout'));
  await page.screenshot({ path: OUT + '80-affiche-editeur.png' });
  await page.click('#posterSave');
  await page.waitForTimeout(800);
  console.log('vignettes =', await page.$$eval('.thumb .thumb-name', (t) => t.map((x) => x.outerHTML).join(' | ')));
  await page.click('.thumb');
  await page.waitForTimeout(1200);
  console.log('diapo affiche =', (await text('.media .poster')).replace(/\n+/g, ' / '), '| image =', await page.evaluate(() => !!document.querySelector('.media .poster .poster-img')));
  console.log('police ajustée =', await page.evaluate(() => document.querySelector('.media .poster-inner').style.fontSize));
  await page.screenshot({ path: OUT + '81-affiche-diapo.png' });
  // modification par la fiche de la diapo
  await page.hover('.thumb');
  await page.click('.thumb [data-act="edit"]');
  await page.click('#itemPoster');
  await page.fill('#pTitle', 'Portes ouvertes 2027');
  await page.selectOption('#pLayout', 'bg');
  await page.click('#posterSave');
  await page.waitForTimeout(800);
  console.log('après modification =', await page.$eval('.thumb .thumb-name', (e) => e.textContent), '| diapo =', (await text('.media .poster-title')));
  await page.screenshot({ path: OUT + '82-affiche-fond.png' });
  // une affiche sans image, thème clair
  await page.click('#posterBtn');
  await page.fill('#pTitle', 'Cross du collège');
  await page.fill('#pText', 'Jeudi 21 janvier, toutes les classes. Pensez à votre tenue de sport et à une bouteille d\'eau. Les parents sont les bienvenus pour encourager les élèves le long du parcours.');
  await page.click('#pThemes .swatch:nth-child(7)');
  await page.click('#posterSave');
  await page.waitForTimeout(600);
  await page.click('.thumb:nth-child(2)');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + '83-affiche-texte.png' });

  // ---------- 2. tableur ----------
  await page.click('#settingsBtn');
  await page.click('[data-tab="sheet"]');
  await page.fill('#sheetUrl', 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit?usp=sharing');
  await page.dispatchEvent('#sheetUrl', 'change');
  await page.waitForTimeout(2500);
  console.log('onglets demandés =', gviz.join(', '));
  console.log('état tableur =', (await text('#sheetStatus')).replace(/\n+/g, ' / '));
  console.log('aperçu agenda =', (await text('#agPreview')).replace(/\n+/g, ' / '));
  console.log('svc =', await page.$$eval('#svcList > div', (ds) => ds.map((d) => d.textContent).filter((t) => /Tableur/.test(t))[0]));
  await page.screenshot({ path: OUT + '84-tableur.png' });
  console.log('bandeau =', (await text('.ticker-copy') || '').slice(0, 300));
  await page.click('[data-tab="show"]');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  await page.click('[data-special="canteen"]');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  await page.click('[data-special="agenda"]');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  await page.click('[data-special="birthday"]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  console.log('anniversaire =', (await text('#birthdayCard')).replace(/\n+/g, ' / '));
  const show = async (type) => { const i = await page.$$eval('.thumb', (t, ty) => t.findIndex((x) => x.querySelector('.thumb-type').textContent === ty), type); await page.click('.thumb:nth-child(' + (i + 1) + ')'); await page.waitForTimeout(1300); };
  await show('🍽️');
  console.log('menu =', (await text('.media .layer:last-child')).replace(/\n+/g, ' / ').slice(0, 200));
  await show('📅');
  console.log('agenda =', (await text('.media .ag-slide')).replace(/\n+/g, ' / '));
  await page.screenshot({ path: OUT + '85-agenda.png' });
  await page.click('#tvBtn');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '86-agenda-tv.png' });
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
