// Mise à jour automatique, relance de secours, reprise après relance ; tableur Google réel (CORS).
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/.sortie/';
(async () => {
  const browser = await chromium.launch();
  const block = async (page) => { for (const h of ['api.open-meteo.com', 'site.api.espn.com', 'data.education.gouv.fr', 'data.iledefrance-mobilites.fr', 'raw.githubusercontent.com']) await page.route('**/' + h + '/**', (r) => r.abort()); };
  const html = fs.readFileSync(__dirname + '/.site/vitrine.html', 'utf8');
  const cur = /name="vitrine-version" content="([^"]+)"/.exec(html)[1];
  console.log('version servie =', cur);

  if (!process.env.ONLYC) {
  // ---------- A. tableur Google réel (feuille publique d'exemple : aucun onglet reconnu attendu) ----------
  {
    const page = await (await browser.newContext()).newPage();
    await block(page);
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://localhost:8765/vitrine.html');
    await page.evaluate(() => localStorage.setItem('rosaTv2Settings', JSON.stringify({ sleep:{ on:false }, sheet:{ url:'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0' } })));
    await page.reload();
    await page.waitForTimeout(9000);
    console.log('A. svc tableur réel =', await page.$$eval('#svcList > div', (ds) => ds.map((d) => d.textContent).filter((t) => /Tableur/.test(t))[0]), '| erreurs :', errs.length);
    await page.context().close();
  }

  // ---------- B. nouvelle version publiée → rechargement tout seul ----------
  {
    const ctx = await browser.newContext({ viewport:{ width:1280, height:720 } });
    const page = await ctx.newPage();
    await block(page);
    let loads = 0, checks = 0;
    page.on('load', () => loads++);
    page.on('console', (m) => { if (/relancée/.test(m.text())) console.log('   console :', m.text()); });
    await page.route('**/vitrine.html?v=*', (r) => { checks++; r.fulfill({ contentType:'text/html', body: html.replace(cur, '99991231-2359-nouvel') }); });
    await page.clock.install();
    await page.goto('http://localhost:8765/vitrine.html?tv');
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('rosaTv2Settings', JSON.stringify({ sleep:{ on:false } })); });
    await page.reload();
    await page.waitForTimeout(1500);
    const before = loads;
    await page.clock.fastForward('01:35');
    await page.waitForTimeout(3000);
    console.log('B. vérifications =', checks, '| rechargements =', loads - before, '| toujours en diffusion =', await page.evaluate(() => document.body.classList.contains('tv')));
    await page.clock.fastForward('31:00');
    await page.waitForTimeout(3000);
    console.log('   2e vérification =', checks, '| pas de boucle de rechargement =', loads - before === 1);
    await ctx.close();
  }

  }
  // ---------- C. diapo bloquée 3 fois → relance de secours + reprise ----------
  {
    const ctx = await browser.newContext({ viewport:{ width:1280, height:720 } });
    const page = await ctx.newPage();
    await block(page);
    let loads = 0;
    page.on('load', () => loads++);
    page.on('console', (m) => { if (/bloquée|relancée/.test(m.text())) console.log('   console :', m.text()); });
    // simule un minuteur de diapo perdu (12 s = durée d'une affiche)
    await page.clock.install();
    await page.addInitScript(() => {
      const st = window.setTimeout;
      window.setTimeout = function(fn, ms){ if (ms === 12000 && window.__drop) return 0; return st.apply(this, arguments); };
    });
    await page.goto('http://localhost:8765/vitrine.html');
    await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); localStorage.setItem('rosaTv2Settings', JSON.stringify({ sleep:{ on:false } })); });
    await page.reload();
    await page.waitForTimeout(1200);
    for (const t of ['Affiche A', 'Affiche B']){
      await page.click('#posterBtn');
      await page.fill('#pTitle', t);
      await page.click('#posterSave');
      await page.waitForTimeout(400);
    }
    await page.evaluate(() => { window.__drop = true; });
    await page.keyboard.press('t');   // mode diffusion
    await page.waitForTimeout(800);
    const shownBefore = await page.$eval('.media .poster-title', (e) => e.textContent);
    const first = loads;
    for (let i = 1; i <= 4; i++){
      await page.clock.fastForward('01:00');
      await page.waitForTimeout(1200);
      const t = await page.$eval('.media .layer:last-child .poster-title', (e) => e.textContent).catch(() => '?');
      console.log('C. +' + i + ' min : diapo =', t, '| rechargements =', loads - first);
    }
    await page.waitForTimeout(2000);
    const st = await page.evaluate(() => ({ tv: document.body.classList.contains('tv'), slide: (document.querySelector('.media .layer.show .poster-title') || {}).textContent, playing: (document.getElementById('statusText') || {}).textContent }));
    console.log('   après relance :', JSON.stringify(st), '| affiches conservées =', await page.$$eval('.thumb', (t) => t.length), '| avant :', shownBefore);
    await page.screenshot({ path: OUT + '90-apres-relance.png' });
    await ctx.close();
  }
  await browser.close();
})();
