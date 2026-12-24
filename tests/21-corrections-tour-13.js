// Tour 13 : urgence qui revenait, photos illisibles, restauration sans perte, dates.
const { chromium } = require('playwright');
const assert = require('assert');
const fs = require('fs');
const ONLY = process.env.ONLY || 'ABCDE';
const OUT = __dirname + '/.sortie/', PAGE = 'http://localhost:8765/vitrine.html';
const ID = 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit';
// vacances 2026-2027 de la zone C (« end » : jour de la reprise)
const CAL = { at:Date.parse('2027-01-01'), src:'test', periods:[['Toussaint', '2026-10-17', '2026-11-02'], ['Noël', '2026-12-19', '2027-01-04'], ['Hiver', '2027-02-06', '2027-02-22'], ['Printemps', '2027-04-03', '2027-04-19'], ['Été', '2027-07-03', '2027-09-01']]
  .map((p) => ({ name:'Vacances de ' + p[0], start:p[1], end:p[2] })) };
async function open(browser, o){
  const ctx = await browser.newContext({ viewport:{ width:1920, height:1080 }, timezoneId:'Europe/Paris', locale:'fr-FR', serviceWorkers:'block', permissions:['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  page.errors = []; page.asked = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await ctx.route(/^https:/, (r) => {
    const m = /docs\.google\.com\/.*[?&]sheet=([^&]+)/.exec(r.request().url()), n = m && decodeURIComponent(m[1]);
    if (!m || !o.sheet) return r.abort();
    page.asked.push(n);
    return r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, contentType:'text/csv', body: n in o.sheet ? o.sheet[n] : Object.values(o.sheet)[0] });
  });
  await ctx.route('**/localhost:8765/data/**', (r) => r.fulfill({ status:404, body:'' }));
  await page.clock.install({ time:new Date(o.time) });
  await ctx.addInitScript(([s, slow]) => {
    if (slow) window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 100);
    if (localStorage.getItem('rosaTvWizardDone')) return;
    localStorage.setItem('rosaTvWizardDone', '1');
    Object.keys(s).forEach((k) => localStorage.setItem(k, JSON.stringify(s[k])));
  }, [Object.assign({ rosaTv2Settings:Object.assign({ sleep:{ on:false }, autoPlay:false, decor:'off' }, o.settings), rosaTvCalendar:CAL }, o.store), !!o.slow]);
  await page.goto(PAGE + (o.tv ? '?tv' : ''));
  await page.waitForTimeout(700);
  return page;
}
const tab = (page, t) => page.evaluate((n) => { if (!document.getElementById('drawer').classList.contains('open')) document.getElementById('settingsBtn').click(); document.querySelector('[data-tab="' + n + '"]').click(); }, t);
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rosaTv2Settings')));
const ticker = (page) => page.$$eval('#tickerInner .ticker-copy:first-child span', (x) => [...new Set(x.map((y) => y.textContent))]);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const close = async (p) => { errors.push(...p.errors); await p.context().close(); };

  const urls = (s) => ({ sheet:{ url:s } });
  // ---------- A. tableur : urgence, cases vides, changement de lien, mercredi
  if (ONLY.includes('A')){
    const H = 'Horodateur,Type,Message,Titre,Jour,Jusqu\'au,Code,Validé\n', U = 'Message d\'urgence,Titre,Type,Jusqu\'à\n', B = 'Message dans le bandeau';
    const sheet = { 'Flash info':'Message,Du,Au\nPremier tableur,,\n', Urgence:U + 'Restez en classe,Test,abri,\n', Formulaire:H + '06/01/2027 11:40:00,' + B + ',Avant midi,,,,,\n06/01/2027 14:10:00,' + B + ',Mercredi après-midi,,,,,\n' + ',,,,,,,FALSE\n'.repeat(30) };
    const page = await open(browser, { time:'2027-01-06T09:33:00+01:00', sheet, settings:Object.assign({ autoReload:false }, urls(ID)) });
    const urgent = () => page.evaluate(() => document.body.classList.contains('urgent-on')), run = async (ms) => { await page.clock.runFor(ms); await page.waitForTimeout(400); };
    await page.waitForTimeout(800); assert(await urgent(), 'message d\'urgence');
    // ligne effacée, puis envoi validé : le message ne revient pas
    sheet.Urgence = U; await run(62e3); assert(!(await urgent()), 'effacé');
    await page.evaluate(() => document.querySelector('#formWait .btn-accent').click()); await page.waitForTimeout(200);
    assert(!(await urgent()), 'le message effacé est revenu');
    // nouveau message, puis autre changement du tableur : il reste
    sheet.Urgence = U + 'Nouveau,Test,abri,\n'; await run(62e3); assert(await urgent());
    await page.evaluate(() => document.querySelector('#formWait .btn').click()); await page.waitForTimeout(200); assert(await urgent(), 'le nouveau message a disparu');
    sheet.Urgence = U; await run(62e3); assert(!(await urgent()));
    // cases à cocher sur 30 lignes vides : aucune erreur signalée
    await tab(page, 'sheet'); const iss = await page.textContent('#sheetIssues'); assert(/Aucune erreur/.test(iss), iss);
    // envoyé le mercredi après les cours : attend jusqu'au jeudi ; envoyé avant midi : jusqu'au soir
    await page.clock.setFixedTime(new Date('2027-01-07T08:30:00+01:00'));
    await page.click('#sheetLoad'); await page.waitForTimeout(900);
    const w = await ticker(page); console.log('A. jeudi, bandeau :', w); assert(w.includes('Mercredi après-midi') && !w.includes('Avant midi'));
    await close(page);

    // lien du tableur changé pendant une lecture : c'est le nouveau qui est lu
    const q = await open(browser, { time:'2027-01-05T09:33:00+01:00', sheet, settings:Object.assign({ autoReload:false, weatherTips:false, countdown:{ ticker:false, events:[] } }, urls(ID)) });
    let hold = []; const ID2 = ID.replace('1AbCd', '2ZzYy');
    await q.context().route(/docs\.google\.com/, async (r) => {
      const u = r.request().url(), nom = decodeURIComponent(/[?&]sheet=([^&]+)/.exec(u)[1]);
      if (hold) await new Promise((ok) => hold.push(ok));
      return r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, contentType:'text/csv', body: u.includes('2ZzYy') ? 'Message,Du,Au\nSecond tableur,,\n' : sheet[nom] || sheet['Flash info'] }).catch(() => {});
    });
    await tab(q, 'sheet'); await q.click('#sheetLoad'); await q.waitForTimeout(200);
    await q.fill('#sheetUrl', ID2); await q.dispatchEvent('#sheetUrl', 'change'); await q.waitForTimeout(100);
    const l = hold; hold = null; l.forEach((ok) => ok());
    await q.waitForFunction(() => /Second tableur/.test(document.getElementById('tickerInner').textContent), null, { timeout:8000 });
    await close(q);
    console.log('A. tableur : bon');
  }

  // ---------- B. photos illisibles ou trop grandes, restauration interrompue
  if (ONLY.includes('B')){
    const page = await open(browser, { time:'2027-01-05T09:33:00+01:00', settings:{ autoReload:false } });
    const big = Buffer.from((await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const x = c.getContext('2d'); for (let i = 0; i < 4000; i++){ x.fillStyle = 'hsl(' + (i * 37 % 360) + ',60%,50%)'; x.fillRect((i * 97) % 4000, (i * 61) % 3000, 90, 70); } return c.toDataURL('image/jpeg', 0.95).split(',')[1]; })), 'base64');
    const M = __dirname + '/fichiers/';
    await page.setInputFiles('#fileInput', [{ name:'IMG_1234.HEIC', mimeType:'', buffer:Buffer.from('ftypheic faux') }, { name:'abimee.jpg', mimeType:'image/jpeg', buffer:Buffer.from('rien') }, { name:'grande.jpg', mimeType:'image/jpeg', buffer:big }, { name:'photo1.jpg', mimeType:'image/jpeg', buffer:fs.readFileSync(M + 'photo1.jpg') }]);
    await page.waitForFunction(() => /2 diapo\(s\) ajoutée/.test(document.getElementById('toasts').textContent), null, { timeout:15000 });
    const t = await page.textContent('#toasts'); console.log('B.', t);
    assert(/IMG_1234\.HEIC.*iPhone.*JPEG/.test(t) && /abimee\.jpg.*JPEG/.test(t));
    const lire = () => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('vitrineMediaDB'); r.onsuccess = () => { const d = r.result, x = d.transaction(['media', 'blobs']), m = x.objectStore('media').getAll(), b = x.objectStore('blobs').getAll(); x.oncomplete = async () => { const out = {}; for (const v of b.result){ const i = await createImageBitmap(v.blob); out[v.id] = [i.width, i.height, v.blob.size]; } d.close(); ok({ noms:m.result.map((y) => y.name), blobs:Object.values(out) }); }; }; }));
    let D = await lire(); console.log('B. base :', D);
    assert.deepStrictEqual(D.noms.sort(), ['grande.jpg', 'photo1.jpg']);
    const g = D.blobs.find((b) => b[0] === 2560); assert(g && g[1] === 1920 && g[2] < big.length, 'photo réduite');
    assert(D.blobs.some((b) => b[2] === fs.statSync(M + 'photo1.jpg').size), 'petite photo inchangée');

    // sauvegarde d'un autre poste, dont la copie échoue au 2e fichier : rien n'est perdu ici
    const autre = (ids) => { const f = ids.map(() => fs.readFileSync(M + 'photo2.jpg')), h = Buffer.from(JSON.stringify({ app:'rosa-tv', version:3, full:true, exportedAt:'2027-01-04T10:00:00Z', settings:{ defaultDuration:33 }, playlist:ids.map((id, i) => ({ id, type:'image', name:id, order:i, enabled:true })), files:ids.map((id, i) => ({ id, size:f[i].length, type:'image/jpeg' })) }));
      return Buffer.concat([Buffer.from('ROSATV1\n' + String(h.length).padStart(10, '0') + '\n'), h].concat(f)); };
    page.on('dialog', (d) => d.accept());
    await page.evaluate(() => { const put = IDBObjectStore.prototype.put; window.__put = put; let n = 0; IDBObjectStore.prototype.put = function(v){ if (this.name === 'blobs' && ++n === 2) throw new DOMException('Lecture impossible', 'NotReadableError'); return put.apply(this, arguments); }; });
    await page.setInputFiles('#importInput', { name:'x.rosatv', mimeType:'application/octet-stream', buffer:autre(['n1', 'n2', 'n3']) });
    await page.waitForFunction(() => /diapos actuelles n'ont pas changé/.test(document.getElementById('toasts').textContent), null, { timeout:15000 });
    await page.waitForTimeout(300);
    D = await lire(); assert.deepStrictEqual([D.noms.sort(), D.blobs.length], [['grande.jpg', 'photo1.jpg'], 2]);
    assert.notStrictEqual((await saved(page) || {}).defaultDuration, 33);
    // la même, sans incident : tout est remplacé, sans reste
    await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; });
    await Promise.all([page.waitForEvent('load', { timeout:20000 }), page.setInputFiles('#importInput', { name:'x.rosatv', mimeType:'application/octet-stream', buffer:autre(['n1', 'n2', 'n3']) })]);
    await page.waitForTimeout(900);
    D = await lire(); assert.deepStrictEqual([D.noms.sort(), D.blobs.length], [['n1', 'n2', 'n3'], 3]); assert.strictEqual((await saved(page)).defaultDuration, 33);
    // une photo devenue illisible dans le navigateur est sautée, sans écran noir
    await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('vitrineMediaDB'); r.onsuccess = () => { const x = r.result.transaction(['blobs'], 'readwrite'); x.objectStore('blobs').put({ id:'n2', blob:new Blob(['abc'], { type:'image/jpeg' }) }); x.oncomplete = ok; }; }));
    await page.reload(); await page.waitForTimeout(900);
    assert.strictEqual(await page.textContent('#nowName'), 'n1');   // la lecture démarre seule
    await page.clock.runFor(34e3); await page.waitForTimeout(700);
    assert.strictEqual(await page.textContent('#nowName'), 'n3'); assert(/Image illisible/.test(await page.textContent('#strip')));
    await close(page);
    console.log('B. photos et restauration : bonnes');
  }

  // ---------- C. dates et textes
  if (ONLY.includes('C')){
    const cal = { at:Date.parse('2027-01-01'), src:'test', periods:[["Vacances d'Hiver", '2027-02-06', '2027-02-22'], ['Vacances de Printemps', '2027-04-03', '2027-04-19'], ["Pont de l'Ascension", '2027-05-07', '2027-05-08'], ["Vacances d'Été", '2027-07-03', '2027-09-01']].map((p) => ({ name:p[0], start:p[1], end:p[2] })) };
    const page = await open(browser, { time:'2027-02-01T09:00:00+01:00', settings:{ autoReload:false, weatherTips:false }, store:{ rosaTvCalendar:cal } });
    assert.strictEqual(await page.textContent('#barDate'), 'Lundi 1er février');
    const at = async (d) => { await page.clock.setFixedTime(new Date(d)); await page.reload(); await page.waitForTimeout(700); return (await ticker(page)).join(' | '); };
    let t = await at('2027-06-01T09:00:00+02:00'); console.log('C.', t); assert(/avant les vacances d'été/.test(t));
    t = await at('2027-05-07T09:00:00+02:00'); console.log('C.', t); assert(/Bon pont de l'Ascension ! Reprise lundi 10 mai/.test(t) && !/Bonnes vacances/.test(t));
    t = await at('2027-07-20T09:00:00+02:00'); console.log('C.', t); assert(/Bonnes vacances ! Reprise mercredi 1er septembre/.test(t));
    assert.strictEqual(await page.textContent('#barDate'), 'Mardi 20 juillet');
    await page.clock.setFixedTime(new Date('2027-01-11T09:00:00+01:00')); await page.reload(); await page.waitForTimeout(600);
    assert.strictEqual(await page.textContent('#barDate'), 'Lundi 11 janvier');
    // allumage après l'extinction : la page prévient
    await tab(page, 'hours');
    const heure = async (k, v) => { await page.fill('[data-bind="sleep.' + k + '"]', v); await page.dispatchEvent('[data-bind="sleep.' + k + '"]', 'change'); };
    await page.evaluate(() => { const c = document.querySelector('[data-bind="sleep.on"]'); if (!c.checked) c.click(); });
    await heure('start', '18:00'); await heure('end', '07:30');
    assert(/doit être après l'allumage.*chaque jour/.test(await page.textContent('#sleepInfo')));
    await heure('start', '07:30'); await heure('end', '18:00'); assert(!/doit être après/.test(await page.textContent('#sleepInfo')));
    await close(page);
    console.log('C. textes : bons');
  }

  // ---------- D. diapos trop remplies : rien sous l'alerte ni sous le bandeau, le reste est compté
  if (ONLY.includes('D')){
    const L = 'Réunion de préparation du voyage scolaire en Angleterre pour les classes de quatrième', N = (n, f) => Array.from({ length:n }, (x, i) => f(i)).join('\n');
    const sheet = { 'Flash info':'Message,Du,Au\nBonjour,,\n',
      Menus:'Date,Entrée,Plat,Dessert,Pictos,Allergènes\n05/01/2027,Salade de lentilles aux échalotes et vinaigrette moutardée,"Émincé de dinde sauce forestière aux champignons de Paris ou poisson pané au citron, pommes de terre rissolées et haricots verts",Tarte aux pommes maison ou corbeille de fruits,"bio, local","Gluten, lait, œufs, moutarde"\n',
      Agenda:'Date,Heure,Fin,Événement,Lieu\n' + N(20, (i) => `0${5 + i % 5}/01/2027,1${i % 8}:00,1${1 + i % 8}:30,${L},Salle polyvalente`),
      'Vie scolaire':'Date,Heure,Classe,Information,Salle\n' + N(15, () => `05/01/2027,8h-10h,"5eB, 5eC et 4eA",${L},Laboratoire de sciences 2`),
      Clubs:'Jour,Club,Heure,Salle,Détail\n' + N(12, (i) => `mardi,Club de création de jeux de société et de robots,12h30-13h20,Salle informatique ${i},Inscription auprès de la vie scolaire du collège`) };
    const page = await open(browser, { time:'2027-01-05T09:33:00+01:00', sheet, settings:Object.assign({ autoReload:false, autoPlay:false, decor:'off' }, urls(ID)),
      store:{ rosaTvBirthdays:Array.from({ length:14 }, (x, i) => ({ id:'b' + i, name:'Marie-Clémentine de La Rochefoucauld ' + i, cls:'6eA', d:5, m:1 })) } });
    await page.waitForTimeout(700);
    const mesure = (sel) => page.evaluate((sel) => {
      const f = document.getElementById('frame').getBoundingClientRect(), a = document.getElementById('alertCard').getBoundingClientRect(), al = document.getElementById('frame').classList.contains('has-alert');
      const bar = document.getElementById('barClock').getBoundingClientRect(), l = Array.from(document.querySelectorAll('#media .layer, .layer')).pop(), bad = [];
      const w = document.createTreeWalker(l, 4); let n;
      while ((n = w.nextNode())){ if (!n.data.trim()) continue; const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (!b.width) continue;
        if (b.bottom > bar.top + 1 || b.top < f.top) bad.push('bandeau : ' + n.data); if (al && b.left < a.right && b.right > a.left && b.top < a.bottom - 2) bad.push('alerte : ' + n.data); }
      return { al, bad, vus:sel ? Array.from(l.querySelectorAll(sel)).filter((x) => x.offsetHeight).length : 0, plus:(l.querySelector('.ag-more:not([hidden])') || {}).textContent || '' };
    }, sel);
    for (const [type, sel, total] of [['agenda', '.ag-ev', 20], ['viesco', '.vs-row', 15], ['clubs', '.cl-card', 12], ['canteen'], ['birthday']]){
      if (!(await page.locator('#drawer.open').count())) await page.click('#settingsBtn');
      await page.evaluate((t) => document.querySelector('[data-special="' + t + '"], [data-add="' + t + '"], #add-' + t).click(), type);
      await page.waitForTimeout(300);
      await page.evaluate(() => { const c = document.querySelectorAll('#strip .thumb'); c[c.length - 1].click(); });
      for (const alerte of [false, true]){
        if (alerte) await page.evaluate(() => document.getElementById('alertTestBtn').click());
        await page.clock.runFor(1200); await page.waitForTimeout(900);
        const r = await mesure(sel); console.log('D.', type, alerte ? 'avec alerte' : 'sans alerte', r.vus, r.plus);
        assert.strictEqual(r.al, alerte); assert.deepStrictEqual(r.bad, []);
        if (sel){ assert(r.vus >= 3); assert.strictEqual(+(/\+ (\d+)/.exec(r.plus) || [0, 0])[1] + r.vus, total); }
        if (alerte) await page.evaluate(() => document.getElementById('alertTestBtn').click());
      }
      await page.clock.runFor(1200);
    }
    await close(page);
    console.log('D. diapos remplies : bonnes');
  }

  // ---------- E. classes du collège : une seule écriture, liste modifiable
  if (ONLY.includes('E')){
    const sheet = { 'Flash info':'Message,Du,Au\nBonjour,,\n', 'Vie scolaire':'Date,Heure,Classe,Information,Salle\n' + ['6e1', '"5ème 2, 5E3 et 41"', '6e à 3e', '3e 5', '6eA', '5eme7', 'Latinistes de 4e', '3.4', 'Tous les 6e'].map((c) => '05/01/2027,8h,' + c + ',Info,').join('\n') + '\n',
      Scores:'Concours,Équipe,Points\nDéfi,6e2,10\nDéfi,Les 5 As,8\nDéfi,3ème 5,7\n', Anniversaires:'Prénom,Nom,Classe,Date de naissance\nZoé,T.,4°3,05/01/2014\n' };
    const page = await open(browser, { time:'2027-01-05T09:33:00+01:00', sheet, settings:Object.assign({ autoReload:false, autoPlay:false }, urls(ID)), store:{ rosaTvBirthdays:[{ id:'a', name:'Tom', cls:'6e3', d:9, m:1 }] } });
    await page.waitForTimeout(700);
    const show = async (t) => { await page.evaluate((x) => document.querySelector('[data-special="' + x + '"]').click(), t); await page.waitForTimeout(200); await page.evaluate(() => { const c = document.querySelectorAll('#strip .thumb'); c[c.length - 1].click(); }); await page.waitForTimeout(900); };
    await show('viesco');
    const cls = () => page.$$eval('.layer:last-child .vs-cls', (l) => l.map((x) => x.textContent));
    assert.deepStrictEqual(await cls(), ['6eme1', '5eme2, 5eme3 et 4eme1', '6e à 3e', '3eme5', '6eA', '5eme7', 'Latinistes de 4e', '3eme4', 'Tous les 6e']);
    const larges = await page.$$eval('.layer:last-child .vs-cls', (l) => l.filter((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 2).map((x) => x.textContent)); assert.deepStrictEqual(larges, []);
    await page.screenshot({ path:OUT + '211-classes.png' });
    await show('scores'); assert.deepStrictEqual(await page.$$eval('.layer:last-child .sc-name', (l) => l.map((x) => x.textContent)), ['6eme2', 'Les 5 As', '3eme5']);
    await tab(page, 'sheet'); const iss = await page.textContent('#sheetIssues'); console.log('E.', iss);
    assert(/Aucune erreur/.test(iss) && /« 6eA » absente/.test(iss) && /« 5eme7 » absente/.test(iss) && (iss.match(/absente de la liste/g) || []).length === 2);
    // anniversaires : anciens, saisis, importés
    await tab(page, 'birthday'); assert(/17 classes : 4 en 6e, 4 en 5e, 4 en 4e, 5 en 3e/.test(await page.textContent('#classesInfo')));
    assert.strictEqual(await page.$$eval('#classOptions option', (o) => o.length), 17);
    await page.screenshot({ path:OUT + '212-classes.png' });
    await page.fill('#bdName', 'Inès'); await page.fill('#bdClass', '5e4'); await page.click('#bdAdd');
    await page.fill('#bdPaste', 'Léa M. ; 4ème 2 ; 12/03/2013'); await page.click('#bdImport'); await page.waitForTimeout(300);
    const c = await page.$$eval('#bdList .cl', (l) => l.map((x) => x.textContent).sort()); console.log('E. anniversaires :', c);
    assert(['4eme2', '5eme4', '6eme3'].every((x) => c.includes(x)));
    // liste modifiée : tout suit
    await page.evaluate(() => { const t = document.getElementById('sClasses'); t.value = t.value.replace(/eme/g, 'e') + ', 6eA'; t.dispatchEvent(new Event('change')); });
    await page.evaluate(() => Array.from(document.querySelectorAll('#strip .thumb')).find((x) => /Vie scolaire/.test(x.textContent + x.title)).click()); await page.waitForTimeout(900);
    assert.deepStrictEqual((await cls()).slice(0, 5), ['6e1', '5e2, 5e3 et 4e1', '6e à 3e', '3e5', '6eA']);
    await tab(page, 'sheet'); assert(!/6eA/.test(await page.textContent('#sheetIssues')));
    await close(page);
    console.log('E. classes : bonnes');
  }

  console.log('ERREURS :', errors.length ? errors : 'aucune');
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
