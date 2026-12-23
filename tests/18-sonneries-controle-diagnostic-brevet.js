// Tour 10 : sonneries, contrôle du tableur, « Tester cette TV », coin brevet, mode essentiel.
const { chromium } = require('playwright');
const assert = require('assert');
const ONLY = process.env.ONLY || 'ABC';
const OUT = __dirname + '/.sortie/', PAGE = 'http://localhost:8765/vitrine.html';
const ID = 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit';
const CORS = { 'access-control-allow-origin':'*' };

async function open(browser, o){
  const ctx = await browser.newContext({ viewport:o.size || { width:1920, height:1080 }, timezoneId:'Europe/Paris', locale:'fr-FR', serviceWorkers:'block', permissions:['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  page.errors = []; page.answer = null;
  page.on('pageerror', (e) => page.errors.push(e.message));
  await ctx.route(/^https:/, (r) => {
    const u = r.request().url(), m = /docs\.google\.com\/.*[?&]sheet=([^&]+)/.exec(u), n = m && decodeURIComponent(m[1]);
    if (page.answer){ const a = page.answer(u); if (a) return a === 'coupe' ? r.abort() : r.fulfill(Object.assign({ headers:CORS }, a)); }
    if (m && o.sheet) return r.fulfill({ headers:CORS, contentType:'text/csv', body: n in o.sheet ? o.sheet[n] : Object.values(o.sheet)[0] });
    if (/bonne-photo/.test(u)) return r.fulfill({ path:__dirname + '/fichiers/photo-test.jpg' });
    return r.abort();
  });
  await ctx.route('**/localhost:8765/data/**', (r) => r.fulfill({ status:404, body:'' }));
  await page.clock.install({ time:new Date(o.time) });
  await ctx.addInitScript((s) => {
    if (localStorage.getItem('rosaTvWizardDone')) return;
    localStorage.setItem('rosaTvWizardDone', '1');
    Object.keys(s).forEach((k) => localStorage.setItem(k, JSON.stringify(s[k])));
  }, Object.assign({ rosaTv2Settings:Object.assign({ sleep:{ on:false }, autoPlay:false, decor:'off' }, o.settings) }, o.store));
  await page.goto(PAGE);
  await page.waitForTimeout(600);
  return page;
}
const tab = (page, t) => page.evaluate((n) => { if (!document.getElementById('drawer').classList.contains('open')) document.getElementById('settingsBtn').click(); document.querySelector('[data-tab="' + n + '"]').click(); }, t);
const bell = (page) => page.evaluate(() => (document.getElementById('barBell').hidden ? null : document.getElementById('bellNow').textContent + ' | ' + document.getElementById('bellNext').textContent));
const at = async (page, hm) => { await page.clock.setFixedTime(new Date(hm)); await page.evaluate(() => { const i = document.getElementById('sBells'); i.dispatchEvent(new Event('change')); }); return bell(page); };
const overflow = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect();
  return [...e.querySelectorAll('*')].filter((x) => { const b = x.getBoundingClientRect(); return b.width && (b.bottom > r.bottom + 2 || b.right > r.right + 2 || b.top < r.top - 2); }).map((x) => x.className + ':' + x.textContent.slice(0, 30)); }, sel);
const add = async (page, t) => { await page.evaluate((x) => { document.querySelectorAll('[data-special]').forEach((b) => { if (b.textContent === 'Retirer') b.click(); }); document.querySelector('[data-special="' + x + '"]').click(); }, t); await page.waitForTimeout(1200); };

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  // ---------- A. sonneries
  if (ONLY.includes('A')){
    const own = 'M1 ; 8h30 ; 9h25\nM2 ; 9h30 ; 10:25\nM3 ; 10h40 ; 11h35\nM4 ; 11h40 ; 12h35\nS1 ; 13h50 ; 14h45\nS2 ; 14.50 ; 15h45\nfaux ; 25h ; 26h\nenvers ; 10h ; 9h\n; 8h ; 9h';
    const page = await open(browser, { time:'2027-01-05T09:50:00+01:00', settings:{ bells:{ on:true, own, wed:'' } } });
    const T = {};
    for (const [h, attendu] of Object.entries({
      '07:50':null, '08:10':'Bonjour ! | Début des cours dans 20 min', '08:30':'M1 · jusqu\'à 9h25 | Récré dans 1 h 55', '09:27':'Interclasse · jusqu\'à 9h30 | M2 dans 3 min',
      '10:20':'M2 · jusqu\'à 10h25 | Récré dans 5 min', '10:25':'Récréation · jusqu\'à 10h40 | Reprise dans 15 min', '10:40':'M3 · jusqu\'à 11h35 | Repas dans 1 h 55',
      '12:40':'Pause de midi · jusqu\'à 13h50 | Reprise dans 1 h 10', '14:00':'S1 · jusqu\'à 14h45 | Fin des cours dans 1 h 45', '15:44':'S2 · jusqu\'à 15h45 | Fin des cours dans 1 min', '15:45':null })){
      T[h] = await at(page, '2027-01-05T' + h + ':10+01:00');
      assert.strictEqual(T[h], attendu, h + ' : ' + T[h]);
      assert(await page.evaluate(() => ['bellNow', 'bellNext'].every((i) => { const e = document.getElementById(i), b = document.getElementById('barBell'); return b.hidden || e.getBoundingClientRect().right <= b.getBoundingClientRect().right - 4 && e.scrollWidth <= e.clientWidth + 1; })), h + ' : texte rogné');
    }
    console.log('A. mardi :', T);
    // mercredi : matin seulement ; samedi, vacances, férié : rien
    assert.strictEqual(await at(page, '2027-01-06T12:00:00+01:00'), 'M4 · jusqu\'à 12h35 | Fin des cours dans 35 min');
    for (const d of ['2027-01-06T14:00:00+01:00', '2027-01-09T10:00:00+01:00', '2026-11-11T10:00:00+01:00']) assert.strictEqual(await at(page, d), null, d);
    await page.clock.setFixedTime(new Date('2027-01-06T09:00:00+01:00'));
    await tab(page, 'hours');
    await page.fill('#sBellsWed', 'Accueil ; 8h45 ; 9h15'); await page.dispatchEvent('#sBellsWed', 'change');
    assert.strictEqual(await bell(page), 'Accueil · jusqu\'à 9h15 | Fin des cours dans 15 min');
    const info = await page.$$eval('#bellsInfo p', (x) => x.map((p) => p.textContent));
    console.log('A. lignes signalées :', info);
    assert.strictEqual(info.length, 4); assert(/25h/.test(info[0]) && /après le début/.test(info[1]) && /nom du cours absent/.test(info[2]));
    // une pause nommée, et le bandeau reste visible s'il n'a plus que cela
    await page.fill('#sBells', 'M1 ; 8h ; 10h\nGrande récré ; 10h ; 10h20\nM2 ; 10h20 ; 12h'); assert.strictEqual(await at(page, '2027-01-05T10:05:00+01:00'), 'Grande récré · jusqu\'à 10h20 | Reprise dans 15 min');
    await at(page, '2027-01-05T09:57:00+01:00');
    await page.screenshot({ path:OUT + '181-sonneries.png' });
    // la minute qui passe met à jour l'affichage toute seule
    await page.clock.setSystemTime(new Date('2027-01-05T09:58:58+01:00')); await page.clock.runFor(4000);
    assert(/Récré dans 1 min/.test(await bell(page)), await bell(page));
    await page.click('[data-bind="bells.on"] + span'); assert.strictEqual(await bell(page), null);
    errors.push(...page.errors); await page.context().close();

    // horaires du collège : inscrits d'office, modifiables, jamais remis tout seuls
    const lu = (p) => p.evaluate(() => ({ own:document.getElementById('sBells').value, slots:JSON.parse(localStorage.getItem('rosaTv2Settings') || '{}').slots, bell:document.getElementById('barBell').hidden ? null : document.getElementById('bellNext').textContent }));
    for (const [nom, settings, attendu] of [
      ['réglages anciens', {}, 'Récré dans 17 min'],
      ['liste restée vide', { bells:{ on:true, own:'', wed:'' }, slots:[{ id:'recre1', name:'Récré', from:'10:00', to:'10:20', exclusive:true }, { id:'midi', name:'Midi', from:'11:45', to:'13:30' }] }, 'Récré dans 17 min'],
      ['liste saisie', { bells:{ on:true, own:'X ; 9h ; 10h', wed:'' } }, 'Fin des cours dans 27 min'],
      ['liste vidée exprès', { bells:{ on:true, own:'', wed:'', v:1 } }, null]]){
      const p = await open(browser, { time:'2027-01-04T09:33:00+01:00', settings });
      let L = await lu(p); assert.strictEqual(L.bell, attendu, nom + ' : ' + L.bell);
      if (nom === 'liste restée vide'){
        await tab(p, 'hours'); assert(!(await p.isVisible('#bellsReset')));
        const cr = await p.$$eval('#slotList .slot-row', (x) => x.map((r) => [...r.querySelectorAll('input[type=time]')].map((i) => i.value).join('-')));
        assert.deepStrictEqual(cr, ['09:50-10:10', '11:45-13:30']);   // l'exemple est corrigé, le créneau modifié reste
        await p.fill('#sBells', ''); await p.dispatchEvent('#sBells', 'change'); assert.strictEqual((await lu(p)).bell, null);
        await p.clock.runFor(1000); await p.reload(); await p.waitForTimeout(500); assert.strictEqual((await lu(p)).own, '', 'une liste vidée doit le rester');
        await tab(p, 'hours'); await p.click('#bellsReset'); L = await lu(p); assert(/^M1 ; 8h00/.test(L.own) && L.bell === 'Récré dans 17 min');
      }
      errors.push(...p.errors); await p.context().close();
    }
    console.log('A. horaires d\'office : bons');
  }

  // ---------- B. contrôle du tableur
  if (ONLY.includes('B')){
    const sheet = {
      'Flash info':'"Message","Du","Au","Remarques"\n"Réunion","04/01/2027","31/02/2027",""\n"Sortie","10/01/2027","05/01/2027",""\n"","04/01/2027","",""\n',
      Menus:'"Date","Entrée","Plat"\n"04/01/2027","Soupe","Pâtes"\n"4 janvier 2027","Salade","Riz"\n"lundi","Radis","Dinde"\n"05/01/2072","Radis","Dinde"\n"06/01/2027","",""\n',
      Anniversaires:'"Prénom","Nom","Classe","Date de naissance"\n"Léa","M.","4eB","12/13/2013"\n"Hugo","B.","6eA","05/01"\n"Zoé","","","" \n',
      Agenda:'"Date","Heure","Fin","Événement"\n"07/01/2027","tôt","","Conseil"\n"08/01/2027","17h30","","Oral de stage 3e"\n"08/01/2027","","",""\n',
      Affiches:'"Titre","Image"\n"Cross","photo.jpg"\n"Loto","https://exemple.fr/pas-partagee.jpg"\n',
      Galerie:'"Image","Légende"\n"https://exemple.fr/bonne-photo.jpg","Cross"\n"","Oubli"\n',
      'Vie scolaire':'"Date","Classe"\n"04/01/2027","5eB"\n',
      Scores:'"Équipe","Points"\n"5eB","beaucoup"\n"4eA","1 250"\n',
      Clubs:'"Jour","Club"\n"parfois","Échecs"\n"mardi","Chorale"\n',
      Sonneries:'"Jour","Cours","Début","Fin"\n"","M1","08:30:00","09:25:00"\n"","M2","9h30","9h"\n"mercredi","Matinée","8h30","11h"\n'
    };
    const page = await open(browser, { time:'2027-01-04T09:00:00+01:00', sheet, settings:{ sheet:{ url:ID } } });
    await page.waitForFunction(() => !document.getElementById('sheetWarn').hidden, null, { timeout:15000 });
    console.log('B. pastille :', await page.textContent('#sheetWarn'));
    await page.click('#sheetWarn');
    const lire = () => page.$$eval('#sheetIssues .si-list > *', (x) => { let t = ''; return x.map((e) => { if (e.className === 'si-tab'){ t = e.textContent; return ''; } return t + ' | ' + e.textContent; }).filter(Boolean); });
    let L = await lire();
    console.log('B. à corriger :\n  ' + L.join('\n  '));
    const has = (re) => assert(L.some((x) => re.test(x)), 'manque ' + re);
    has(/Flash info \| .*« Remarques » non reconnue/); has(/Flash info \| Ligne 2 .*31\/02\/2027.*« Au »/); has(/Flash info \| Ligne 3 .*jamais/); has(/Flash info \| Ligne 4 .*message vide/);
    has(/Menus \| Ligne 3 .*deux menus/); has(/Menus \| Ligne 4 .*« lundi » non comprise/); has(/Menus \| Ligne 5 .*2072/); has(/Menus \| Ligne 6 .*aucun plat/);
    has(/Anniversaires \| Ligne 2 .*12\/13\/2013/); has(/Agenda \| Ligne 2 .*« tôt »/); has(/Agenda \| Ligne 4 .*événement absent/);
    has(/Affiches \| Ligne 2 .*https/); has(/Galerie \| Ligne 3 .*absent/); has(/Vie scolaire \| Ligne 1 .*« Information »/); has(/Scores \| Ligne 2 .*« beaucoup »/); has(/Clubs \| Ligne 2 .*« parfois »/); has(/Sonneries \| Ligne 3 .*après le début/);
    assert(!L.some((x) => /Hugo|Chorale|1 250|CDI|Urgence/.test(x)), 'faux signalement');
    const n = +(await page.textContent('#sheetBadge'));
    assert.strictEqual(n, L.filter((x) => !/ℹ/.test(x)).length);
    // les bonnes lignes restent utilisées
    assert.strictEqual(await bell(page), 'M1 · jusqu\'à 9h25 | Fin des cours dans 25 min');
    await page.clock.runFor(1000);
    await page.click('#sheetIssues button:has-text("Vérifier")');
    await page.waitForFunction(() => /inaccessible/.test(document.getElementById('sheetIssues').textContent), null, { timeout:15000 });
    L = await lire(); has(/Affiches \| Ligne 3 .*image inaccessible/); assert.strictEqual(L.filter((x) => /inaccessible/.test(x)).length, 1);
    await page.click('#sheetIssues button:has-text("Copier")'); await page.waitForTimeout(200);
    const cp = await page.evaluate(() => navigator.clipboard.readText()); console.log('B. copie :', cp.split('\n').slice(0, 3)); assert(/à corriger :\n- Flash info, ligne 2/.test(cp) && !/Remarques/.test(cp));
    await page.screenshot({ path:OUT + '182-controle-tableur.png' });
    // tout corrigé : plus de pastille
    Object.keys(sheet).forEach((k) => delete sheet[k]); sheet.Menus = '"Date","Entrée","Plat"\n"04/01/2027","Soupe","Pâtes"\n';
    await page.click('#sheetLoad'); await page.waitForFunction(() => document.getElementById('sheetWarn').hidden, null, { timeout:15000 });
    assert(/Aucune erreur/.test(await page.textContent('#sheetIssues')));
    // première ligne sans titres
    delete sheet.Menus; sheet.Feuille1 = '"Bonjour","à tous"\n"x","y"\n';
    await page.click('#sheetLoad'); await page.waitForFunction(() => /Premier onglet/.test(document.getElementById('sheetIssues').textContent), null, { timeout:15000 });
    errors.push(...page.errors); await page.context().close();
  }

  // ---------- C. diagnostic, coin brevet, mode essentiel
  if (ONLY.includes('C')){
    const page = await open(browser, { time:'2027-01-05T10:07:00+01:00', settings:{ brevet:{ own:'', dates:'01/02/2027 ; Stage d\'observation des 3e ; 05/02/2027\n12/05/2027 ; Brevet blanc\nn\'importe quoi' } } });
    const bon = { 'api.open-meteo.com':'{"current":{"time":"2027-01-05T10:00","temperature_2m":3}}', 'site.api.espn.com':'{"events":[]}', 'data.education.gouv.fr':'{"results":[]}', 'data.iledefrance-mobilites.fr':'{"results":[]}', 'raw.githubusercontent.com':'{"x":1}' };
    page.answer = (u) => { const h = new URL(u).host;
      if (h === 'site.api.espn.com') return { headers:{ 'access-control-allow-origin':'https://filtre.exemple' }, contentType:'text/html', body:'<h1>Site bloqué</h1>' };       // page de filtrage, illisible par la page
      if (h === 'data.education.gouv.fr') return { contentType:'text/html', body:'<h1>Accès refusé</h1>' };              // page de filtrage lisible
      if (h === 'raw.githubusercontent.com') return 'coupe';
      if (h === 'clem43774.github.io') return { status:404, body:'' };
      return { contentType:'application/json', body:bon[h] || 'ok' }; };
    const lire = () => page.evaluate(() => ({ sum:document.querySelector('#diagResult .dg-sum').textContent, rows:[...document.querySelectorAll('#diagResult .svc > div')].map((d) => d.textContent), txt:(document.getElementById('diagText') || {}).value || '' }));
    const test = async () => { await page.click('#diagGo'); await page.waitForFunction(() => document.querySelector('#diagResult .dg-sum') && !document.getElementById('diagGo').disabled, null, { timeout:40000 }); return lire(); };
    await tab(page, 'system');
    let D = await test();
    console.log('C. diagnostic :', D);
    const row = (h) => D.rows.find((r) => r.indexOf(h) !== -1);
    assert(/^✕ 3 site/.test(D.sum)); assert(/✓/.test(row('open-meteo')) && /✕.*filtrage/.test(row('espn')) && /✕.*filtrage/.test(row('education')) && /✕.*aucune réponse/.test(row('raw.github')) && /!.*GitHub Pages/.test(row('github.io')) && /✓.*juste/i.test(row('Heure')));
    assert(['espn', 'education', 'raw.github'].every((h) => D.txt.split('Déjà accessibles')[0].indexOf(h) !== -1) && D.txt.split('Déjà accessibles')[0].indexOf('open-meteo') === -1);
    await page.click('#diagResult button:has-text("Copier")'); await page.waitForTimeout(200); assert.strictEqual((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, ''), D.txt);
    await page.locator('#diagSection').scrollIntoViewIfNeeded(); await page.screenshot({ path:OUT + '183-diagnostic.png' });
    // horloge fausse, puis plus rien du tout
    page.answer = (u) => { const h = new URL(u).host; return h === 'clem43774.github.io' ? { body:'vitrine-version' } : { contentType:'application/json', body:(bon[h] || 'ok').replace('T10:00', 'T12:00') }; };
    D = await test(); console.log('C. horloge :', D.sum, '|', row('Heure')); assert(/Aucun site bloqué/.test(D.sum) && /✕.*fausse/i.test(row('Heure')) && !D.txt);
    page.answer = () => 'coupe';
    D = await test(); console.log('C. coupé :', D.sum); assert(/Aucun site ne répond/.test(D.sum) && !D.txt);

    // coin brevet
    await add(page, 'brevet');
    const br = () => page.evaluate(() => ({ q:document.querySelector('.br-q').textContent, r:document.querySelector('.br-rep').textContent, d:[...document.querySelectorAll('.br-d')].map((x) => [...x.children].map((y) => y.textContent).join(' ').replace(/\u00a0/g, ' ')) }));
    let B = await br();
    console.log('C. brevet :', B, '|', await page.textContent('#brevetInfo'));
    assert.deepStrictEqual(B.d, ['J-27 Stage d\'observation des 3edu 1er février au 5 février', 'J-127 Brevet blanc12 mai', 'J-170 Brevet : les épreuves écrites24, 25 et 28 juin']);
    assert(/2 date\(s\) reconnue\(s\) · 1 ligne/.test(await page.textContent('#brevetInfo')));
    assert(!(await page.$('.br-slide.reveal'))); await page.clock.runFor(14000); assert(await page.$('.br-slide.reveal'));
    await page.evaluate(() => { document.getElementById('drawerClose').click(); }); await page.waitForTimeout(700);
    await page.screenshot({ path:OUT + '184-brevet.png' });
    // toutes les questions tiennent à l'écran, une différente par jour d'école
    const qs = require('../source/ressources/brevet.json'), vues = new Set();
    for (let i = 0; i < 160; i++){
      const d = new Date(Date.UTC(2027, 0, 4 + i, 9)); if ([0, 6].includes(d.getUTCDay())) continue;
      await page.clock.setFixedTime(d);
      await page.evaluate((far) => { const i = document.querySelector('[data-bind="farRead"]'); if (i.checked !== far) i.click(); document.querySelector('.thumb').click(); }, i % 2 === 1);
      await page.waitForFunction(() => document.querySelectorAll('.br-slide').length); 
      const o = await page.evaluate(() => { const all = [...document.querySelectorAll('.br-slide')], e = all[all.length - 1], r = e.getBoundingClientRect(); return { q:e.querySelector('.br-q').textContent, bad:[...e.querySelectorAll('*')].filter((x) => { const b = x.getBoundingClientRect(); return b.width && (b.bottom > r.bottom + 1 || b.right > r.right + 1 || b.top < r.top - 1 || x.scrollWidth > x.clientWidth + 2 && /br-j|br-n/.test(x.className)); }).map((x) => x.className) }; });
      assert(!o.bad.length, o.q + ' déborde : ' + o.bad); vues.add(o.q);
    }
    console.log('C. questions vues :', vues.size, 'sur', qs.length); assert.strictEqual(vues.size, qs.length);

    // mode essentiel : onglets avancés masqués, choix gardé
    await tab(page, 'system'); await page.click('#modeSimple');
    const vis = () => page.$$eval('.tab', (t) => t.filter((x) => x.offsetParent).map((x) => x.dataset.tab).join(' '));
    assert.strictEqual(await vis(), 'show canteen flash birthday sheet'); assert(await page.isVisible('#urgGo') && !(await page.isVisible('#sDuration')) && !(await page.isVisible('#busQuery')));
    console.log('C. familles :', await page.$$eval('.grp > summary', (x) => x.map((s) => s.textContent.replace(/\s+/g, ' ').trim())));
    await page.screenshot({ path:OUT + '185-essentiel.png' });
    await page.clock.runFor(1000); await page.reload(); await page.waitForTimeout(500); await page.evaluate(() => document.getElementById('settingsBtn').click());
    assert.strictEqual(await vis(), 'show canteen flash birthday sheet');
    await page.click('#modeFull'); assert.strictEqual((await vis()).split(' ').length, 9); await page.waitForTimeout(300); await page.screenshot({ path:OUT + '186-tout.png' });
    errors.push(...page.errors); await page.context().close();
  }

  console.log('ERREURS :', errors.length ? errors : 'aucune');
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
