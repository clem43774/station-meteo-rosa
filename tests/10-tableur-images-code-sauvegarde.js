// Tour 6 : affiches + galerie du tableur, code de verrouillage, sauvegarde complète.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/.sortie/';
const M = __dirname + '/fichiers/';
const PHOTO = fs.readFileSync(__dirname + '/fichiers/photo-test.jpg');
const PHOTO2 = fs.readFileSync(M + 'photo2.jpg');
const CORS = { 'access-control-allow-origin':'*', 'content-type':'text/csv; charset=utf-8' };
const ONLY = process.env.ONLY || 'ABC';
const pad = (n) => String(n).padStart(2, '0');
const fr = (d) => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();

async function setup(browser, opts){
  const ctx = await browser.newContext({ viewport:{ width:1600, height:900 }, timezoneId:'Europe/Paris', locale:'fr-FR', acceptDownloads:true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|CORS/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('dialog', (d) => { page._dialogs = (page._dialogs || []).concat(d.message()); d.accept(); });
  for (const h of ['api.open-meteo.com', 'site.api.espn.com', 'data.education.gouv.fr', 'data.iledefrance-mobilites.fr', 'raw.githubusercontent.com']) await page.route('**/' + h + '/**', (r) => r.abort());
  if (opts && opts.clock) await page.clock.install();
  await page.goto('http://localhost:8765/vitrine.html');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('vitrineMediaDB'); });
  await page.evaluate((s) => { localStorage.setItem('rosaTv2Settings', JSON.stringify(s)); }, (opts && opts.settings) || { sleep:{ on:false }, autoPlay:false });
  await page.reload();
  await page.waitForTimeout(1000);
  return { ctx, page, errors };
}
const text = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\n+/g, ' / ') : null; }, sel);
const vis = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !!(e.offsetWidth || e.offsetHeight); }, sel);

(async () => {
  const browser = await chromium.launch();

  // ================= A. Affiches et galerie depuis le tableur =================
  if (ONLY.includes('A')){
    const { page, errors } = await setup(browser);
    const now = new Date();
    const imgReq = [];
    const SHEETS = {
      'Flash info': 'Message,Du,Au\nUn message,,\n',
      'Affiches': 'Titre,Texte,Ligne du bas,Pictogramme,Couleur,Image,Disposition,Du,Au\n'
        + 'Concert de Noël,"La chorale du collège chante pour les fêtes.\nEntrée libre.",Vendredi 18 décembre · 18 h,🎄,vert,https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp_q/view?usp=sharing,fond,,\n'
        + 'Club échecs,Tous les jeudis midi en salle 14,,♟️,Bleu,,,,\n'
        + 'Affiche expirée,Ne doit pas passer,,,,,,01/11/2026,10/11/2026\n'
        + ',Une affiche sans titre mais avec du texte,,,jaune,https://img.example/absente.jpg,,,\n',
      'Galerie': 'Image,Légende,Du,Au\n'
        + 'https://img.example/a.jpg,Sortie au musée (5e),,\n'
        + '"https://img.example/b.jpg, https://www.dropbox.com/s/xyz/c.jpg?dl=0",Cross 2026,,\n'
        + 'https://img.example/cassee.jpg,Image introuvable,,\n'
        + 'https://img.example/future.jpg,Pas encore,01/03/2027,\n'
    };
    await page.route('**/docs.google.com/spreadsheets/d/**', (r) => {
      const name = new URL(r.request().url()).searchParams.get('sheet');
      r.fulfill({ headers:CORS, body: SHEETS[name] || SHEETS['Flash info'] });
    });
    await page.route('**/drive.google.com/**', (r) => { imgReq.push(r.request().url()); r.fulfill({ contentType:'image/jpeg', body:PHOTO }); });
    await page.route('**/www.dropbox.com/**', (r) => { imgReq.push(r.request().url()); r.fulfill({ contentType:'image/jpeg', body:PHOTO2 }); });
    await page.route('**/img.example/**', (r) => {
      const u = r.request().url();
      imgReq.push(u);
      if (/absente|cassee/.test(u)) r.fulfill({ status:404, body:'' });
      else r.fulfill({ contentType:'image/jpeg', body: /b\.jpg/.test(u) ? PHOTO2 : PHOTO });
    });
    await page.click('#settingsBtn');
    await page.click('[data-tab="sheet"]');
    await page.fill('#sheetUrl', 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit?usp=sharing');
    await page.click('#sheetLoad');
    await page.waitForTimeout(1500);
    console.log('A. état tableur =', await text(page, '#sheetStatus'));
    await page.click('.sheet-help summary');
    await page.screenshot({ path: OUT + '100-tableur-aide.png' });
    await page.click('[data-tab="show"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="sheetposters"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="gallery"]');
    await page.click('#drawerClose');
    await page.waitForTimeout(400);
    console.log('A. vignettes =', await page.$$eval('.thumb', (t) => t.map((x) => x.querySelector('.thumb-name').textContent + ' [' + x.querySelector('.thumb-dur').textContent + ']' + (x.querySelector('.thumb-flag') ? ' ' + x.querySelector('.thumb-flag').textContent : '')).join(' | ')));
    // durée de chaque affiche : 2 s
    await page.dblclick('.thumb:nth-child(1)');
    console.log('A. libellé durée =', await page.textContent('label[for="itemDur"]'), '| valeur =', await page.inputValue('#itemDur'));
    await page.fill('#itemDur', '2');
    await page.click('#itemOk');
    await page.dblclick('.thumb:nth-child(2)');
    console.log('A. libellé durée galerie =', await page.textContent('label[for="itemDur"]'));
    await page.fill('#itemDur', '2');
    await page.click('#itemOk');
    await page.click('.thumb:nth-child(1)');
    await page.waitForTimeout(1500);
    console.log('A. affiches : pages =', await page.$$eval('.media .layer.show .page', (p) => p.length), '| compteur =', await text(page, '.media .layer.show .page-count'),
      '| page 1 =', await text(page, '.media .layer.show .page.on'), '| image fond =', await page.evaluate(() => { const p = document.querySelector('.media .layer.show .page.on .poster'); return p.className + ' ' + (p.querySelector('.poster-img') ? p.querySelector('.poster-img').style.backgroundImage.slice(0, 60) : '-'); }));
    await page.screenshot({ path: OUT + '101-affiches-tableur-1.png' });
    await page.keyboard.press(' ');   // lecture
    await page.waitForTimeout(2300);
    console.log('A. après 2,3 s : page =', await text(page, '.media .layer.show .page.on'), '| compteur =', await text(page, '.media .layer.show .page-count'), '| thème =', await page.evaluate(() => document.querySelector('.media .layer.show .page.on .poster').className));
    await page.screenshot({ path: OUT + '102-affiches-tableur-2.png' });
    await page.keyboard.press(' ');   // pause
    await page.waitForTimeout(2500);
    console.log('A. en pause, la page ne change pas =', await text(page, '.media .layer.show .page-count'));
    await page.keyboard.press(' ');
    // la diapo suivante : galerie
    await page.waitForFunction(() => document.querySelector('.frame').dataset.slide === 'gallery', null, { timeout:15000 });
    await page.waitForTimeout(400);
    console.log('A. diapo =', await page.evaluate(() => document.querySelector('.frame').dataset.slide), '| pages galerie =', await page.$$eval('.media .layer.show .page', (p) => p.length),
      '| légende =', await text(page, '.media .layer.show .page.on .gal-cap'), '| img chargée =', await page.evaluate(() => { const i = document.querySelector('.media .layer.show .page.on .gal-img'); return i && i.naturalWidth; }));
    await page.screenshot({ path: OUT + '103-galerie.png' });
    await page.waitForTimeout(2000);
    console.log('A. galerie page suivante =', await text(page, '.media .layer.show .page.on .gal-cap'), '|', await text(page, '.media .layer.show .page-count'));
    console.log('A. liens d\'images demandés =', [...new Set(imgReq)].map((u) => u.replace(/^https:\/\//, '')).join(' , '));
    console.log('A. vignettes ensuite =', await page.$$eval('.thumb', (t) => t.map((x) => x.querySelector('.thumb-name').textContent + ' [' + x.querySelector('.thumb-dur').textContent + ']').join(' | ')));
    await page.click('#settingsBtn');
    await page.click('[data-tab="show"]');
    console.log('A. service tableur =', await page.evaluate(() => [...document.querySelectorAll('#svcList b')].map((b) => b.textContent + ' : ' + b.nextSibling.textContent).find((t) => /Tableur/.test(t))));
    console.log('A. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }

  // ================= B. Code de verrouillage =================
  if (ONLY.includes('B')){
    const { page, errors } = await setup(browser, { clock:true });
    await page.setInputFiles('#fileInput', [M + 'photo1.jpg', M + 'photo2.jpg']);
    await page.waitForTimeout(800);
    await page.click('#settingsBtn');
    await page.click('[data-tab="system"]');
    console.log('B. avant :', await text(page, '#lockState'), '| bouton 🔒 visible =', await vis(page, '#lockBtn'));
    await page.fill('#lockNew', '1234'); await page.fill('#lockNew2', '1235');
    await page.click('#lockSave');
    console.log('B. codes différents → enregistré ? ', await page.evaluate(() => !!localStorage.getItem('rosaTvLock')));
    await page.fill('#lockNew2', '1234');
    await page.click('#lockSave');
    console.log('B. après :', await text(page, '#lockState'), '| stocké =', await page.evaluate(() => localStorage.getItem('rosaTvLock')), '| bouton 🔒 =', await vis(page, '#lockBtn'));
    await page.locator('.lock-set').scrollIntoViewIfNeeded();
    await page.screenshot({ path: OUT + '104-code-reglage.png' });
    // verrouiller maintenant
    await page.click('#lockBtn');
    await page.waitForTimeout(200);
    console.log('B. régie verrouillée : fenêtre =', await vis(page, '#lockModal'), '| tiroir ouvert =', await page.evaluate(() => document.getElementById('drawer').classList.contains('open')));
    const st0 = await page.textContent('#statusText');
    await page.keyboard.press('Escape');
    await page.click('#lockModal', { position:{ x:5, y:5 } });
    await page.keyboard.press(' ');
    console.log('B. Échap / espace sans code : fenêtre toujours là =', await vis(page, '#lockModal'), '| lecture inchangée =', st0 === await page.textContent('#statusText'));
    // mauvais code
    for (const k of ['0', '0', '0', '0']) await page.click('#lockPad button:text-is("' + k + '")');
    console.log('B. mauvais code :', await page.textContent('#lockMsg'));
    await page.screenshot({ path: OUT + '105-regie-verrouillee.png' });
    // glisser-déposer refusé
    await page.evaluate(() => {});
    // bon code au clavier
    await page.keyboard.type('1234');
    await page.waitForTimeout(200);
    console.log('B. bon code : fenêtre =', await vis(page, '#lockModal'), '| bouton 🔒 =', await vis(page, '#lockBtn'));
    // lancement de la diffusion → reverrouillé
    await page.click('#tvBtn');
    await page.waitForTimeout(500);
    console.log('B. diffusion : tv =', await page.evaluate(() => document.body.classList.contains('tv')), '| fenêtre code =', await vis(page, '#lockModal'));
    const slide0 = await page.textContent('#nowCount');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(200);
    console.log('B. → en diffusion verrouillée : code demandé =', await vis(page, '#lockModal'), '| titre =', await page.textContent('#lockTitle'), '| diapo inchangée =', slide0 === await page.textContent('#nowCount'));
    await page.screenshot({ path: OUT + '106-tv-code.png' });
    await page.click('#lockCancel');
    // bouton « Quitter » de la barre TV
    await page.mouse.move(400, 300); await page.mouse.move(420, 320);
    await page.click('.tv-ui [data-cmd="exit-tv"]');
    console.log('B. clic Quitter : code demandé =', await vis(page, '#lockModal'), '| toujours en tv =', await page.evaluate(() => document.body.classList.contains('tv')));
    // 5 mauvais essais
    for (let i = 0; i < 5; i++) await page.keyboard.type('9999');
    console.log('B. 5 erreurs :', await page.textContent('#lockMsg'));
    await page.keyboard.type('1234');
    console.log('B. bon code pendant le blocage :', await page.textContent('#lockMsg'), '| tv =', await page.evaluate(() => document.body.classList.contains('tv')));
    await page.clock.fastForward('01:05');
    console.log('B. fenêtre toujours ouverte après le blocage =', await vis(page, '#lockModal'));
    await page.keyboard.type('1234');
    await page.waitForTimeout(300);
    console.log('B. après 1 min, bon code : fenêtre =', await vis(page, '#lockModal'), '| tv (Quitter exécuté) =', await page.evaluate(() => document.body.classList.contains('tv')));
    // la fenêtre de code en diffusion disparaît seule
    await page.click('#tvBtn');
    await page.keyboard.press('Escape');
    await page.clock.fastForward('00:31');
    console.log('B. fenêtre en diffusion fermée seule après 30 s =', !(await vis(page, '#lockModal')), '| tv =', await page.evaluate(() => document.body.classList.contains('tv')));
    // reverrouillage de la régie après 15 min sans rien toucher
    await page.keyboard.press('Escape');
    await page.keyboard.type('1234');
    await page.waitForTimeout(200);
    console.log('B. sortie de diffusion avec le code : tv =', await page.evaluate(() => document.body.classList.contains('tv')), '| fenêtre =', await vis(page, '#lockModal'));
    await page.clock.fastForward('14:00');
    console.log('B. 14 min : verrouillée =', await vis(page, '#lockModal'));
    await page.clock.fastForward('01:30');
    console.log('B. 15 min 30 : verrouillée =', await vis(page, '#lockModal'), '| titre =', await page.textContent('#lockTitle'));
    // rechargement : verrouillée d'office ; lancer la diffusion reste possible sans code
    await page.reload();
    await page.waitForTimeout(1200);
    console.log('B. au chargement : verrouillée =', await vis(page, '#lockModal'), '| bouton diffusion =', await vis(page, '#lockTv'));
    await page.click('#lockTv');
    await page.waitForTimeout(400);
    console.log('B. diffusion sans code : tv =', await page.evaluate(() => document.body.classList.contains('tv')), '| fenêtre =', await vis(page, '#lockModal'));
    // le code est exclu des sauvegardes ; suppression du code
    await page.keyboard.press('t');
    await page.keyboard.type('1234');
    await page.waitForTimeout(200);
    await page.click('#settingsBtn');
    await page.click('[data-tab="system"]');
    const [dl] = await Promise.all([ page.waitForEvent('download'), page.click('#exportBtn') ]);
    const json = fs.readFileSync(await dl.path(), 'utf8');
    console.log('B. réglages exportés contiennent le code ?', /rosaTvLock|"h":/.test(json));
    await page.click('#lockDel');
    console.log('B. code supprimé :', await text(page, '#lockState'), '| stocké =', await page.evaluate(() => localStorage.getItem('rosaTvLock')));
    console.log('B. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }

  // ================= C. Sauvegarde complète =================
  if (ONLY.includes('C')){
    const { page, errors } = await setup(browser);
    await page.setInputFiles('#fileInput', [M + 'photo1.jpg', M + 'clip.webm']);
    await page.waitForTimeout(1000);
    await page.click('#posterBtn');
    await page.fill('#pTitle', 'Affiche sauvegardée');
    await page.setInputFiles('#pImgInput', __dirname + '/fichiers/photo-test.jpg');
    await page.waitForTimeout(500);
    await page.click('#posterSave');
    await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="weather"]').catch(() => {});
    await page.click('#settingsBtn');
    await page.click('[data-tab="show"]');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="countdown"]');
    await page.fill('#sDuration', '9'); await page.press('#sDuration', 'Enter');
    await page.click('[data-tab="system"]');
    console.log('C. avant sauvegarde :', await text(page, '#backupInfo'));
    await page.dblclick('.thumb:nth-child(1)');
    await page.fill('#itemName', 'Photo renommée');
    await page.fill('#itemTo', '2027-06-30');
    await page.click('#itemOk');
    const before = await page.$$eval('.thumb .thumb-name', (t) => t.map((x) => x.textContent));
    const [dl] = await Promise.all([ page.waitForEvent('download'), page.click('#backupBtn') ]);
    const file = __dirname + '/.sortie/' + dl.suggestedFilename();
    await dl.saveAs(file);
    const buf = fs.readFileSync(file);
    const len = parseInt(buf.slice(8, 18).toString(), 10);
    const head = JSON.parse(buf.slice(19, 19 + len).toString());
    console.log('C. fichier =', dl.suggestedFilename(), buf.length, 'octets | début =', JSON.stringify(buf.slice(0, 8).toString()), '| diapos =', head.playlist.length, '| fichiers =', head.files.map((f) => f.type + ':' + f.size).join(', '), '| somme =', 19 + len + head.files.reduce((a, f) => a + f.size, 0));
    console.log('C. info après :', await text(page, '#backupInfo'));
    await page.locator('#backupBtn').scrollIntoViewIfNeeded();
    await page.screenshot({ path: OUT + '107-sauvegarde.png' });
    // nouvel ordinateur : tout effacé
    await page.evaluate(() => new Promise((res) => { localStorage.clear(); const r = indexedDB.deleteDatabase('vitrineMediaDB'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
    await page.evaluate(() => { localStorage.setItem('rosaTv2Settings', JSON.stringify({ sleep:{ on:false }, autoPlay:false })); });
    await page.reload();
    await page.waitForTimeout(1000);
    console.log('C. page vide : diapos =', await page.$$eval('.thumb', (t) => t.length));
    await page.click('#settingsBtn');
    await page.click('[data-tab="show"]');
    page._dialogs = [];
    await page.setInputFiles('#importInput', file);
    await page.waitForEvent('load');
    await page.waitForTimeout(1500);
    console.log('C. question posée =', (page._dialogs[0] || '').replace(/\n+/g, ' / '));
    const after = await page.$$eval('.thumb .thumb-name', (t) => t.map((x) => x.textContent));
    console.log('C. restauré : diapos =', after.join(' | '), '| identique =', JSON.stringify(before) === JSON.stringify(after));
    console.log('C. durée par défaut =', await page.evaluate(() => JSON.parse(localStorage.getItem('rosaTv2Settings')).defaultDuration), '| fin photo =', await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('vitrineMediaDB'); r.onsuccess = () => { const g = r.result.transaction('media').objectStore('media').getAll(); g.onsuccess = () => res(g.result.filter((m) => m.name === 'Photo renommée').map((m) => m.to).join()); }; })));
    await page.click('.thumb:nth-child(1)');
    await page.waitForTimeout(800);
    console.log('C. photo affichée =', await page.evaluate(() => { const i = document.querySelector('.media .layer.show img'); return i && i.naturalWidth; }));
    await page.click('.thumb:nth-child(2)');
    await page.waitForTimeout(1500);
    console.log('C. vidéo lisible =', await page.evaluate(() => { const v = document.querySelector('.media .layer.show video'); return v && v.readyState >= 2 && v.videoWidth; }));
    await page.click('.thumb:nth-child(3)');
    await page.waitForTimeout(800);
    console.log('C. affiche avec image =', await page.evaluate(() => !!document.querySelector('.media .layer.show .poster-img')), '|', await text(page, '.media .layer.show .poster-title'));
    await page.click('#settingsBtn');
    await page.click('[data-tab="system"]');
    console.log('C. info =', await text(page, '#backupInfo'));
    // ancien format .json toujours accepté
    const [dj] = await Promise.all([ page.waitForEvent('download'), page.click('#exportBtn') ]);
    const jf = __dirname + '/.sortie/reglages.json';
    await dj.saveAs(jf);
    page._dialogs = [];
    await page.setInputFiles('#importInput', jf);
    await page.waitForEvent('load');
    await page.waitForTimeout(1000);
    console.log('C. import .json :', (page._dialogs[0] || '').replace(/\n+/g, ' / '), '| diapos =', await page.$$eval('.thumb', (t) => t.length));
    // fichier abîmé
    fs.writeFileSync(__dirname + '/.sortie/abime.rosatv', buf.slice(0, 19 + len + 100));
    await page.click('#settingsBtn');
    await page.setInputFiles('#importInput', __dirname + '/.sortie/abime.rosatv');
    await page.waitForTimeout(800);
    console.log('C. fichier tronqué :', await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | ')));
    console.log('C. ERRORS:', errors.length ? errors : 'none');
    await page.context().close();
  }
  await browser.close();
})();
