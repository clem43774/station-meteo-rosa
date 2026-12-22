const { chromium } = require('playwright');
const fs = require('fs');
const data = JSON.parse(fs.readFileSync(__dirname + '/../data/vitrine.json', 'utf8'));
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const when of ['2026-12-18T10:00:00', '2026-12-28T10:00:00', '2027-05-06T10:00:00', '2027-05-07T10:00:00', '2027-01-06T14:00:00', '2027-01-08T19:00:00', '2027-01-04T07:10:00']) {
    const ctx = await browser.newContext({ timezoneId:'Europe/Paris', locale:'fr-FR', viewport:{ width:1400, height:800 } });
    const page = await ctx.newPage();
  await ctx.addInitScript(() => { try{ localStorage.setItem('rosaTvWizardDone', '1'); }catch(e){} });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date(when + '+01:00'));
    for (const h of ['api.open-meteo.com', 'site.api.espn.com', 'data.education.gouv.fr']) await page.route('**/' + h + '/**', (r) => r.abort());
    data.genere = new Date(when + '+01:00').toISOString();
    await page.route('**/raw.githubusercontent.com/**', (r) => r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, json:data }));
    await page.goto('http://localhost:8765/vitrine.html');
    await page.waitForTimeout(2500);
    await page.click('#settingsBtn');
    await page.click('[data-tab="hours"]');
    const info = await page.textContent('#sleepInfo');
    await page.click('[data-tab="flash"]');
    const msgs = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ticker-copy span')].map((s) => s.textContent))].join(' | '));
    console.log(when, '\n   veille :', info, '\n   bandeau :', msgs || '(vide)');
    await ctx.close();
  }
  console.log('erreurs =', errors.length ? errors : 'aucune');
  await browser.close();
})();
