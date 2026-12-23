// Tour 11 : semaine A/B, créneaux reliés aux sonneries, envois depuis un téléphone (formulaire Google), mode léger.
const { chromium } = require('playwright');
const assert = require('assert');
const fs = require('fs');
const ONLY = process.env.ONLY || 'ABC';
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
const slots = (page) => page.$$eval('#slotList .slot-row', (x) => x.map((r) => [...r.querySelectorAll('input[type=time]')].map((i) => i.value).join('-') + (r.querySelector('input[type=time]').disabled ? ' lié' : '')));
const ticker = (page) => page.$$eval('#tickerInner .ticker-copy:first-child span', (x) => [...new Set(x.map((y) => y.textContent))]);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const close = async (p) => { errors.push(...p.errors); await p.context().close(); };

  // ---------- A. semaine A/B et créneaux
  if (ONLY.includes('A')){
    const week = async (d, settings) => { const p = await open(browser, { time:d + 'T09:33:00+01:00', settings }); const t = await p.evaluate(() => { const b = document.getElementById('barWeek'); return b.hidden ? '' : b.textContent; }); await close(p); return t; };
    // référence : lundi 4 janvier 2027 = A
    const attendu = { '2027-01-04':'Semaine A', '2027-01-08':'Semaine A', '2027-01-11':'Semaine B', '2027-01-18':'Semaine A', '2026-12-18':'Semaine B', '2026-12-11':'Semaine A',
      '2027-01-09':'', '2026-12-23':'', '2026-11-11':'', '2027-09-13':'' };
    const got = {};
    await Promise.all(Object.keys(attendu).map(async (d) => { got[d] = await week(d); }));
    console.log('A. semaines :', got);
    assert.deepStrictEqual(Object.assign({}, attendu, got), attendu);
    assert.strictEqual(await week('2027-01-05', { week:{ on:false, ref:'2027-01-04', letter:'A' } }), '');

    const page = await open(browser, { time:'2027-01-05T09:33:00+01:00' });
    await tab(page, 'hours');
    const info = await page.textContent('#abInfo');
    console.log('A.', await page.textContent('#abLabel'), '|', info);
    assert(/semaine du 4 janvier/.test(await page.textContent('#abLabel')) && /11 janv\. : B · 18 janv\. : A/.test(info));
    assert(await page.isVisible('#abLabel'));
    assert.strictEqual(await page.evaluate(() => { const n = [...document.querySelectorAll('[id]')].map((e) => e.id); return n.filter((x, i) => n.indexOf(x) !== i).join(); }), '', 'identifiants en double');
    // vacances d'hiver (deux semaines) : sautées, l'alternance reprend
    const l = info.match(/: [AB]/g).join(''); assert(/^(: B: A)+$/.test(l), l);
    await page.click('#abPick [data-week="B"]');
    assert.strictEqual(await page.textContent('#barWeek'), 'Semaine B');
    await page.clock.runFor(1000);
    assert.deepStrictEqual((await saved(page)).week, { on:true, ref:'2027-01-04', letter:'B' });

    // créneaux : suivent les sonneries, et leurs modifications
    assert.deepStrictEqual(await slots(page), ['07:30-08:30', '09:50-10:10 lié', '12:00-13:30 lié', '15:20-15:35 lié']);
    await page.fill('#sBells', 'M1 ; 8h ; 9h\nM2 ; 9h05 ; 10h\nM3 ; 10h20 ; 11h15\nM4 ; 11h20 ; 12h15\nS1 ; 13h45 ; 14h40\nS2 ; 15h ; 16h');
    await page.dispatchEvent('#sBells', 'change');
    assert.deepStrictEqual(await slots(page), ['07:30-08:30', '10:00-10:20 lié', '12:15-13:45 lié', '14:40-15:00 lié']);
    await page.clock.setFixedTime(new Date('2027-01-05T10:05:00+01:00'));
    await tab(page, 'show'); await tab(page, 'hours');
    assert(/Récré du matin/.test(await page.textContent('#slotNow')));
    // heures fixes : on garde celles affichées, et elles redeviennent modifiables
    await page.selectOption('#slotList .slot-row:nth-child(2) .slot-link', '');
    await page.fill('#slotList .slot-row:nth-child(2) input[type=time]', '09:59');
    await page.dispatchEvent('#slotList .slot-row:nth-child(2) input[type=time]', 'change');
    await page.fill('#sBells', ''); await page.dispatchEvent('#sBells', 'change');
    assert.deepStrictEqual(await slots(page), ['07:30-08:30', '09:59-10:20', '12:00-13:30 lié', '15:20-15:35 lié']);
    await page.evaluate(() => document.getElementById('abSection').scrollIntoView());
    await page.screenshot({ path:OUT + '191-semaine-creneaux.png' });
    await close(page);

    // mercredi : pas de pause de midi ce jour-là, le créneau garde celle des autres jours
    const w = await open(browser, { time:'2027-01-06T12:15:00+01:00' });
    await tab(w, 'hours'); assert(/Pause méridienne/.test(await w.textContent('#slotNow'))); await close(w);
    // réglages enregistrés avant : créneaux d'origine reliés, créneau modifié intact
    const m = await open(browser, { time:'2027-01-05T09:33:00+01:00', settings:{ bells:{ on:true, own:'', wed:'', v:1 }, slots:[{ id:'recre1', name:'Récré', from:'09:50', to:'10:10' }, { id:'midi', name:'Midi', from:'11:45', to:'13:30' }] } });
    await tab(m, 'hours');
    assert.deepStrictEqual(await slots(m), ['09:50-10:10 lié', '11:45-13:30']);
    assert.strictEqual(await m.inputValue('#sBells'), '', 'une liste vidée le reste');
    await close(m);
    console.log('A. créneaux : bons');
  }

  // ---------- B. formulaire
  if (ONLY.includes('B')){
    const head = 'Horodateur,Type,Message,Titre,Jour,Jusqu\'au,Code\n';
    const sheet = { 'Flash info':'Message,Du,Au\nMessage du tableur,,\n',
      'Réponses au formulaire 1':head + [
        '05/01/2027 08:12:33,Message dans le bandeau,Réunion à 17 h en salle 12,,,,ROSA2027',
        '05/01/2027 08:20:00,Message dans le bandeau,Mauvais code,,,,nimporte',
        '04/01/2027 09:00:00,Message dans le bandeau,Message d\'hier,,,,rosa2027',
        '04/01/2027 18:05:00,Message dans le bandeau,Envoyé hier soir,,,,rosa2027',
        '04/01/2027 09:00:00,Message dans le bandeau,Jusqu\'à vendredi,Collecte,,08/01/2027,rosa2027',
        '04/01/2027 09:00:00,Message dans le bandeau,Pas avant jeudi,,07/01/2027,,rosa2027',
        '05/01/2027 08:00:00,Affiche plein écran,Venez nombreux !,Portes ouvertes,,09/01/2027,rosa2027',
        '05/01/2027 08:00:00,Vie scolaire,Pas de cours de sport en 5eB,,,,rosa2027',
        '05/01/2027 08:00:00,Agenda,Salle polyvalente,Conseil de classe,07/01/2027,,rosa2027',
        '05/01/2027 08:00:00,Agenda,Sans date,,,,rosa2027',
        '05/01/2027 08:00:00,Message dans le bandeau,<b onclick=x>Balise</b>,,,,rosa2027'].join('\n') + '\n' };
    const page = await open(browser, { time:'2027-01-05T09:33:00+01:00', sheet, settings:{ sheet:{ url:ID }, form:{ code:'rosa2027', approve:false }, weatherTips:false, countdown:{ ticker:false, events:[] } } });
    await page.waitForTimeout(1200);
    const t = await ticker(page);
    console.log('B. bandeau :', t);
    for (const x of ['Message du tableur', 'Réunion à 17 h en salle 12', 'Envoyé hier soir', 'Collecte : Jusqu\'à vendredi', '<b onclick=x>Balise</b>']) assert(t.includes(x), x);
    for (const x of ['Mauvais code', 'Message d\'hier', 'Pas avant jeudi']) assert(!t.some((y) => y.includes(x)), x);
    assert(t.some((y) => /cours de sport/.test(y)), 'vie scolaire dans le bandeau');
    await tab(page, 'sheet');
    const info = await page.textContent('#formInfo'), iss = await page.textContent('#sheetIssues');
    console.log('B.', info, '|', iss.replace(/\s+/g, ' '));
    assert(/relié : 10 envois, dont 1 refusé/.test(info) && /Ligne 11.*jour de l'événement est absent/.test(iss) && !/rosa2027/i.test(iss));
    assert(/Conseil de classe/.test(await page.textContent('#agPreview')));
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await tab(page, 'show');
    await page.click('[data-special="sheetposters"]');
    await page.waitForTimeout(900);
    assert(/Portes ouvertes[\s\S]*Venez nombreux/.test(await page.textContent('.media .layer.show')));
    // nouvel envoi : visible en deux minutes, sans relire tout le tableur
    page.asked.length = 0;
    sheet['Réponses au formulaire 1'] += '05/01/2027 09:34:00,Message dans le bandeau,Tout nouveau message,,,,rosa2027\n';
    await page.clock.runFor(125e3); await page.waitForTimeout(500);
    assert((await ticker(page)).includes('Tout nouveau message'));
    assert.deepStrictEqual([...new Set(page.asked)].filter((n) => n !== 'Urgence'), ['Réponses au formulaire 1']);
    // code changé, puis retiré
    await tab(page, 'sheet');
    await page.evaluate(() => { const i = document.getElementById('sFormCode'); i.value = 'autre'; i.dispatchEvent(new Event('change')); });
    assert(!(await ticker(page)).includes('Tout nouveau message') && /dont 11 refusés/.test(await page.textContent('#formInfo')));
    await page.evaluate(() => { const i = document.getElementById('sFormCode'); i.value = ''; i.dispatchEvent(new Event('change')); });
    assert((await ticker(page)).includes('Mauvais code') && /sans code/.test(await page.textContent('#formInfo')));
    await page.click('#formScript');
    const script = await page.evaluate(() => navigator.clipboard.readText());
    assert.strictEqual(script, fs.readFileSync(__dirname + '/../source/ressources/formulaire.gs', 'utf8'));
    new Function(script);   // le script se lit sans erreur
    await page.evaluate(() => document.getElementById('formSection').scrollIntoView());
    await page.screenshot({ path:OUT + '192-formulaire.png' });
    await close(page);

    // l'onglet des réponses placé en premier dans le tableur ne se fait pas prendre pour un autre
    const f = await open(browser, { time:'2027-01-05T09:33:00+01:00', sheet:{ Formulaire:sheet['Réponses au formulaire 1'], 'Flash info':sheet['Flash info'] }, settings:{ sheet:{ url:ID }, form:{ code:'rosa2027', approve:false }, weatherTips:false } });
    await f.waitForTimeout(1200);
    const n = await ticker(f);
    assert(n.includes('Réunion à 17 h en salle 12') && !n.includes('Mauvais code'), n.join(' / '));
    assert(!(await f.isVisible('#urgent')), 'pas de message d\'urgence');
    await close(f);
    console.log('B. formulaire : bon');
  }

  // ---------- C. mode léger
  if (ONLY.includes('C')){
    const store = { rosaTvFlashInfoMessages:['Premier message', 'Un deuxième message très long '.repeat(9).trim(), 'Troisième'] };
    const light = (p) => p.evaluate(() => document.body.classList.contains('light'));
    const page = await open(browser, { time:'2027-01-05T09:33:00+01:00', store, tv:true, slow:true, settings:{ weatherTips:false, countdown:{ ticker:false, events:[] } } });
    assert.strictEqual(await light(page), false);
    for (let i = 0; i < 5 && !await light(page); i++){ await page.clock.runFor(180e3); await page.waitForTimeout(50); }
    assert.strictEqual(await light(page), true, 'affichage lent : activé tout seul');
    const seen = new Set(); let cut = 0;
    for (let i = 0; i < 30; i++){
      const r = await page.evaluate(() => { const s = document.querySelector('#tickerInner span'), t = document.getElementById('tickerTrack').getBoundingClientRect(), b = s.getBoundingClientRect(); return { txt:s.textContent, w:b.width - parseFloat(getComputedStyle(s).paddingRight), max:t.width, n:document.querySelectorAll('#tickerInner span').length }; });
      seen.add(r.txt); if (r.w > r.max) cut++; assert.strictEqual(r.n, 1);
      await page.clock.runFor(2500);
    }
    console.log('C. messages :', [...seen]);
    assert(seen.has('Premier message') && seen.has('Troisième') && seen.size >= 4 && !cut);
    await page.screenshot({ path:OUT + '193-leger.png' });
    // toujours actif après une relance ; « Jamais » le coupe
    await page.reload(); await page.waitForTimeout(500);
    assert.strictEqual(await light(page), true);
    await page.evaluate(() => { const s = document.getElementById('sLight'); s.value = 'off'; s.dispatchEvent(new Event('input')); });
    assert.strictEqual(await light(page), false);
    assert((await page.$$('#tickerInner .ticker-copy')).length === 2, 'le bandeau défile de nouveau');
    await close(page);
    // ordinateur rapide : jamais activé ; « Toujours » marche tout de suite
    const q = await open(browser, { time:'2027-01-05T09:33:00+01:00', store, tv:true });
    await q.clock.runFor(14 * 60e3); await q.waitForTimeout(100);
    assert.strictEqual(await light(q), false);
    await q.evaluate(() => { const s = document.getElementById('sLight'); s.value = 'on'; s.dispatchEvent(new Event('input')); });
    assert.strictEqual(await light(q), true);
    await close(q);
    console.log('C. mode léger : bon');
  }

  console.log('ERREURS :', errors.length ? errors : 'aucune');
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
