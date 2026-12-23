const { chromium } = require('playwright');
const M = __dirname + '/fichiers/';
const OUT = __dirname + '/.sortie/';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport:{ width:1440, height:900 } });
  const page = await ctx.newPage();
  await ctx.addInitScript(() => { try{ localStorage.setItem('rosaTvWizardDone', '1'); }catch(e){} });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/api.open-meteo.com/**', r => r.fulfill({ json:{ current:{ temperature_2m:7.4, weather_code:3, wind_speed_10m:18.2, relative_humidity_2m:81 }, daily:{ precipitation_sum:[2.4], uv_index_max:[1.2] } } }));
  await page.route('**/data.iledefrance.fr/**', r => r.fulfill({ json:{ records:[ { fields:{ dep:'91', couleur:'Orange', phenomene:'vent violent' } }, { fields:{ dep:'75', couleur:'Rouge', phenomene:'orages' } } ] } }));
  const teams = ['PSG','Marseille','Monaco','Lille','Nice','Lyon','Lens','Rennes','Brest','Strasbourg','Toulouse','Nantes','Auxerre','Angers','Le Havre','Lorient','Metz','Paris FC'];
  const fs = require('fs'); const DIR = __dirname + '/fichiers/espn/';
  await page.route('**/site.api.espn.com/**', (r) => { const u = r.request().url(); const m = u.match(/dates=(\d{8})/);
    const f = u.includes('/standings') ? 'standings.json' : m ? 'sb-' + m[1] + '.json' : 'scoreboard.json';
    r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, body: fs.existsSync(DIR + f) ? fs.readFileSync(DIR + f) : '{"events":[]}', contentType:'application/json' }); });
  await page.goto('http://localhost:8765/vitrine.html');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + '10-vide.png' });
  console.log('weather =', await page.textContent('#wxValue'), '| alert =', await page.textContent('#alertText'), '| alert visible =', await page.isVisible('#alertCard'));

  // Ligue 1 : mauvaise clé puis bonne clé
  await page.click('#settingsBtn');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  await page.click('[data-special="ligue1"]');
  await page.waitForTimeout(1500);
  console.log('services =', (await page.$$eval('#svcList > div', ds => ds.map(d => d.textContent))).join(' || '));
  await page.click('#drawerClose');
  await page.waitForTimeout(1200);
  console.log('now =', await page.textContent('#nowName'));
  await page.screenshot({ path: OUT + '11-ligue1.png' });

  // Ajout de photos, réordonnancement, suppression + annulation
  await page.setInputFiles('#fileInput', [M + 'photo1.jpg', M + 'photo2.jpg', M + 'photo3.jpg']);
  await page.waitForTimeout(1500);
  const names = () => page.evaluate(() => [...document.querySelectorAll('.thumb .thumb-name')].map(n => n.textContent));
  console.log('order0 =', await names());
  await page.dragAndDrop('.thumb:nth-child(4)', '.thumb:nth-child(1)', { targetPosition:{ x:10, y:40 } });
  await page.waitForTimeout(300);
  console.log('order1 =', await names());
  await page.hover('.thumb:nth-child(2)');
  await page.click('.thumb:nth-child(2) button[data-act="del"]');
  await page.waitForTimeout(300);
  console.log('after del =', await names());
  await page.click('.toast-btn');
  await page.waitForTimeout(300);
  console.log('after undo =', await names());

  // Modifier : programmer une diapo terminée hier
  await page.dblclick('.thumb:nth-child(3)');
  await page.fill('#itemTo', '2026-12-01');
  await page.fill('#itemDur', '3');
  await page.click('#itemOk');
  await page.waitForTimeout(300);
  console.log('flags =', await page.evaluate(() => [...document.querySelectorAll('.thumb')].map(t => (t.querySelector('.thumb-flag')||{}).textContent || '-')));

  // Bandeau en haut + par-dessus l'image, et déplacement d'un encadré
  await page.click('#settingsBtn');
  await page.click('.tab[data-tab="screen"]');
  await page.selectOption('#bPos', 'top');
  await page.selectOption('#bMode', 'overlay');
  await page.click('#drawerClose');
  await page.waitForTimeout(400);
  const box = await page.locator('#logoCard').boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 200, { steps:8 });
  await page.mouse.up();
  await page.evaluate(() => { document.querySelector('.thumb:nth-child(2)').click(); });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + '12-bandeau-haut.png' });
  console.log('pos saved =', await page.evaluate(() => JSON.parse(localStorage.getItem('rosaTv2Settings')).pos));

  // Espace sur un bouton ayant le focus ne doit pas annuler la pause
  await page.click('[data-cmd="play"] >> nth=1');
  const st1 = await page.textContent('#statusText');
  await page.keyboard.press('Space');
  const st2 = await page.textContent('#statusText');
  console.log('play toggles:', st1, '->', st2);

  // Export
  await page.click('#settingsBtn');
  await page.click('.tab[data-tab="system"]');
  const [dl] = await Promise.all([ page.waitForEvent('download'), page.click('#exportBtn') ]);
  console.log('export file =', dl.suggestedFilename());
  console.log('ERRORS:', errors.length ? errors : 'none');
  await browser.close();
})();
