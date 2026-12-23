const { chromium } = require('playwright');
const M = __dirname + '/fichiers/';
const OUT = __dirname + '/.sortie/';
require('fs').mkdirSync(OUT, { recursive:true });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport:{ width:1440, height:900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push('console: ' + m.text()); });

  // --- Ancienne version : on crée des données « v1 »
  await page.goto('http://localhost:8765/ancienne-version.html');
  await page.setInputFiles('#fileInput', [M + 'photo1.jpg', M + 'photo2.jpg']);
  await page.waitForTimeout(1500);
  const today = new Date();
  await page.evaluate(() => {
    const now = new Date(); now.setHours(0,0,0,0);
    const day = now.getDay(); const mon = new Date(now); mon.setDate(now.getDate() + (day === 0 ? -6 : 1 - day));
    const key = mon.getFullYear() + '-' + String(mon.getMonth()+1).padStart(2,'0') + '-' + String(mon.getDate()).padStart(2,'0');
    const wk = {}; ['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'].forEach(d => wk[d] = { entree:'Salade de carottes', plat:'Poulet basquaise et riz', dessert:'Yaourt aux fruits' });
    localStorage.setItem('rosaTvCanteenWeeks', JSON.stringify({ [key]: wk }));
    localStorage.setItem('rosaTvFlashInfoMessages', JSON.stringify(['Portes ouvertes samedi de 10 h à 12 h', 'Pensez à rendre vos autorisations de sortie']));
    localStorage.setItem('rosaTvShowVocabDe', '0');
    localStorage.setItem('rosaTvWidgetScales', JSON.stringify({ canteenFont:120 }));
  });

  // --- Nouvelle version
  await page.goto('http://localhost:8765/vitrine.html');
  await page.waitForTimeout(1500);
  const migrated = await page.evaluate(() => document.querySelectorAll('.thumb').length);
  const st1 = await page.evaluate(() => ({ status: document.getElementById('statusText').textContent, now: document.getElementById('nowCount').textContent, deSrc: JSON.parse(localStorage.getItem('rosaTv2Settings') || 'null') }));
  console.log('migrated thumbs =', migrated, '| status =', st1.status, st1.now);

  await page.setInputFiles('#fileInput', [M + 'photo3.jpg', M + 'photo4.jpg', M + 'clip.webm', M + 'broken.mp4']);
  await page.waitForTimeout(2500);
  console.log('after add thumbs =', await page.evaluate(() => document.querySelectorAll('.thumb').length));
  console.log('toasts =', await page.evaluate(() => [...document.querySelectorAll('.toast span')].map(s => s.textContent)));

  // ajoute la diapo cantine
  await page.click('#settingsBtn');
  await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
  await page.click('[data-special="canteen"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '1-regie-drawer.png' });
  await page.click('.tab[data-tab="screen"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '2-ecran.png' });
  await page.click('.tab[data-tab="canteen"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '3-cantine.png' });
  await page.click('.tab[data-tab="flash"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '4-flash.png' });
  await page.click('#drawerClose');
  await page.waitForTimeout(400);

  // Suit la lecture pendant ~30 s
  const seen = [];
  for (let i = 0; i < 30; i++){
    const n = await page.evaluate(() => document.getElementById('nowName').textContent);
    if (seen[seen.length-1] !== n) seen.push(n);
    await page.waitForTimeout(1000);
  }
  console.log('sequence =', seen.join(' | '));
  await page.screenshot({ path: OUT + '5-regie.png' });

  // Diapo cantine
  await page.evaluate(() => { const t = [...document.querySelectorAll('.thumb')].find(t => t.textContent.includes('Menu du jour')); t.click(); });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + '6-cantine-slide.png' });

  // Mode TV
  await page.keyboard.press('t');
  await page.waitForTimeout(1500);
  await page.mouse.move(10, 10);
  await page.mouse.move(400, 300);
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '7-tv-ui.png' });
  await page.waitForTimeout(3500);
  await page.evaluate(() => { const t = document.querySelector('.thumb'); }); 
  await page.screenshot({ path: OUT + '8-tv.png' });
  console.log('tv classes =', await page.evaluate(() => document.body.className));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('after esc =', await page.evaluate(() => document.body.className));

  // Rechargement : la playlist doit revenir et la lecture repartir seule
  await page.reload();
  await page.waitForTimeout(2000);
  console.log('after reload thumbs =', await page.evaluate(() => document.querySelectorAll('.thumb').length), '| status =', await page.evaluate(() => document.getElementById('statusText').textContent));
  console.log('ERRORS:', errors.length ? errors : 'none');
  await browser.close();
})();
