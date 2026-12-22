// PDF, police et ouverture de la page sans internet ; fraîcheur de la vigilance ; pastille des services en panne.
const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('assert');
const F = __dirname + '/fichiers/', SITE = __dirname + '/.site/', OUT = __dirname + '/.sortie/';
const URL_PAGE = 'http://localhost:8765/vitrine.html';

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open(url, opts){
    const ctx = await browser.newContext({ viewport:{ width:1600, height:900 }, timezoneId:'Europe/Paris', locale:'fr-FR' });
    const page = await ctx.newPage();
    const ext = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await ctx.route(/^https:/, (r) => { ext.push(new URL(r.request().url()).hostname); r.abort(); });   // tout internet coupé
    if (opts && opts.route) await opts.route(page);
    if (opts && opts.time) await page.clock.install({ time:new Date(opts.time) });
    await ctx.addInitScript(() => { try{ localStorage.setItem('rosaTvWizardDone', '1'); }catch(e){} });
    await page.goto(url);
    await page.waitForTimeout(1000);
    return { ctx, page, ext };
  }

  // 1. PDF et police sans aucun site extérieur, en adresse web puis en fichier local
  for (const url of [URL_PAGE, 'file://' + SITE + 'vitrine.html']){
    const { ctx, page, ext } = await open(url);
    await page.setInputFiles('#fileInput', [F + 'doc.pdf']);
    await page.waitForFunction(() => document.querySelectorAll('.thumb').length > 0, null, { timeout:20000 });
    await page.waitForTimeout(1500);
    const n = await page.$$eval('.thumb', (t) => t.length);
    const font = await page.evaluate(() => document.fonts.check('20px "Archivo Black"') && [...document.fonts].some((f) => /Archivo/.test(f.family) && f.status === 'loaded'));
    console.log('1.', url.slice(0, 5), ': pages du PDF =', n, '| police =', font, '| sites demandés =', [...new Set(ext)].join(', '));
    assert(n >= 1 && font);
    assert(!ext.some((h) => /cdnjs|fonts\.g/.test(h)));
    await page.screenshot({ path: OUT + '150-pdf-' + url.slice(0, 4) + '.png' });
    await ctx.close();
  }

  // 2. Hors ligne : la page se rouvre ; en ligne, la nouvelle version arrive tout de suite
  {
    // copie à part : les autres tests, lancés en même temps, gardent la vraie page
    const COPIE = SITE + 'essai-hors-ligne.html', URL_COPIE = URL_PAGE.replace('vitrine.html', 'essai-hors-ligne.html');
    fs.copyFileSync(SITE + 'vitrine.html', COPIE);
    const { ctx, page } = await open(URL_COPIE + '?tv');
    await page.waitForFunction(async () => (await (await caches.open('rosa-tv-page')).keys()).length === 1, null, { timeout:15000 });
    await ctx.setOffline(true);
    await page.goto(URL_COPIE + '?tv');
    await page.waitForTimeout(1000);
    const v = () => page.evaluate(() => document.querySelector('meta[name="vitrine-version"]').content);
    const v1 = await v();
    console.log('2. hors ligne : page ouverte, version', v1, '| diffusion =', await page.evaluate(() => document.body.classList.contains('tv')));
    assert(await page.evaluate(() => document.body.classList.contains('tv')));
    await ctx.setOffline(false);
    const html = fs.readFileSync(COPIE, 'utf8');
    fs.writeFileSync(COPIE, html.split(v1).join('99990101-0000-abcdef'));
    await page.reload(); await page.waitForTimeout(1500);
    assert.strictEqual(await v(), '99990101-0000-abcdef');
    await ctx.setOffline(true);
    await page.reload(); await page.waitForTimeout(500);
    assert.strictEqual(await v(), '99990101-0000-abcdef');
    console.log('2. nouvelle version prise en ligne, puis gardée hors ligne');
    await ctx.close();
  }

  // 3. Vigilance : un fichier récent dont la lecture chez Météo-France a échoué n'est pas « tout va bien »
  {
    const now = '2026-12-17T10:00:00+01:00';
    const mk = (majH) => ({ genere:'2026-12-17T08:00:00Z', vigilance:{ maj:new Date(Date.parse(now) - majH * 3600e3).toISOString(), periodes:[] }, calendrier:{ periodes:[] } });
    for (const [h, attendu] of [[2, false], [72, true]]){
      const { ctx, page } = await open(URL_PAGE, { time:now, route:(p) => p.route('**/raw.githubusercontent.com/**', (r) => r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, json:mk(h) })) });
      const lire = () => page.evaluate(() => [...document.querySelectorAll('#svcList b')].map((b) => b.textContent + ' : ' + b.nextSibling.textContent).find((t) => /Vigilance/.test(t)));
      const avant = await page.isVisible('#svcWarn');
      await page.clock.runFor(7 * 60e3);
      await page.waitForTimeout(500);
      const titre = await page.getAttribute('#svcWarn', 'title');
      console.log('3. lecture il y a', h, 'h →', await lire(), '| pastille au départ =', avant, '| après 7 min :', await page.textContent('#svcWarn'));
      assert.strictEqual(avant, false);
      assert.strictEqual(/Vigilance/.test(titre), attendu);
      if (attendu){ await page.click('#svcWarn'); await page.waitForTimeout(400); assert(await page.isVisible('#svcList')); await page.screenshot({ path: OUT + '151-pastille.png' }); }
      await ctx.close();
    }
  }
  console.log('ERRORS:', errors.length ? errors : 'none');
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
