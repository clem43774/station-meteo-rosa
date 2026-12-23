// Tour 12 : métier de la semaine, validation des envois du formulaire, script Google.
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
const ticker = (page) => page.$$eval('#tickerInner .ticker-copy:first-child span', (x) => [...new Set(x.map((y) => y.textContent))]);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const close = async (p) => { errors.push(...p.errors); await p.context().close(); };

  // ---------- A. métier de la semaine
  if (ONLY.includes('A')){
    const jobs = JSON.parse(fs.readFileSync(__dirname + '/../source/ressources/metiers.json', 'utf8'));
    jobs.forEach((j) => assert(j.length === 6 && j.every((x) => x && x === x.trim()) && /[.!?]$/.test(j[3]) && /[.!?]$/.test(j[4]), j[0]));
    const page = await open(browser, { time:'2027-01-05T10:00:00+01:00' });
    await tab(page, 'show');
    await page.evaluate(() => document.querySelectorAll('details.grp').forEach((d) => { d.open = true; }));
    await page.click('[data-special="job"]'); await page.waitForTimeout(900);
    const txt = await page.textContent('.per-slide.job'); console.log('A.', txt);
    assert(/métier de la semaine.*Boulanger.*CAP.*si tu aimes/s.test(txt));
    await page.screenshot({ path:OUT + '201-metier.png' });
    // planning de la semaine suivante
    await tab(page, 'stats'); await page.fill('#plDate', '2027-01-11'); await page.dispatchEvent('#plDate', 'change'); await page.waitForTimeout(200);
    assert(/Infirmier/.test(await page.textContent('.pane[data-pane="stats"]')), 'planning');
    // les 40 métiers, une semaine chacun, sans débordement, y compris en gros caractères avec une alerte
    const seen = [], bad = [];
    for (const far of [false, true]){
      await page.evaluate((f) => { ['far', 'has-alert'].forEach((c) => document.querySelector('.frame').classList.toggle(c, f)); }, far);
      for (let k = 0; k < jobs.length; k++){
        await page.clock.setFixedTime(new Date(Date.UTC(2027, 0, 4 + 7 * k, 9)));
        await page.evaluate(() => { const b = document.querySelector('[data-special="job"]'); b.click(); b.click(); });
        await page.waitForFunction((n) => { const s = [...document.querySelectorAll('.per-slide.job')].pop(); return s && s.querySelector('.per-name').textContent === n; }, jobs[k][0], { timeout:5000, polling:20 });
        const r = await page.evaluate(() => { const s = [...document.querySelectorAll('.per-slide.job')].pop(), a = s.getBoundingClientRect(), b = s.lastElementChild.getBoundingClientRect(); return { n:s.querySelector('.per-name').textContent, over:s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1 || b.top < a.top || b.bottom > a.bottom }; });
        if (!far) seen.push(r.n);
        if (r.over) bad.push(r.n + (far ? ' (gros)' : ''));
      }
    }
    console.log('A. débordements :', bad.length ? bad : 'aucun');
    assert.deepStrictEqual(seen, jobs.map((j) => j[0])); assert(!bad.length);
    await close(page);
  }

  // ---------- B. validation des envois
  if (ONLY.includes('B')){
    const head = 'Horodateur,Type,Message,Titre,Jour,Jusqu\'au,Code,Validé\n', D = '05/01/2027 08:', B = 'Message dans le bandeau';
    const rows = [
      [D + '10:00', B, 'Case cochée', '', '', '', 'rosa2027', 'TRUE'], [D + '11:00', B, 'Case vide', '', '', '', 'rosa2027', 'FALSE'],
      [D + '12:00', B, 'Écrit oui', '', '', '', 'rosa2027', 'Oui'], [D + '13:00', B, 'Écrit non', '', '', '', 'rosa2027', 'non'],
      [D + '14:00', B, 'Sans réponse', '', '', '', 'rosa2027', ''], [D + '15:00', B, 'Mauvais code', '', '', '', 'zzz', ''],
      ['04/01/2027 09:00:00', B, 'Périmé', '', '', '', 'rosa2027', ''], [D + '16:00', 'Agenda', 'Salle 4', '<i>Conseil</i>', '07/01/2027', '', 'rosa2027', ''],
      [D + '17:00', B, 'Écrit bof', '', '', '', 'rosa2027', 'bof']];
    const csv = () => head + rows.map((r) => r.join(',')).join('\n') + '\n';
    const sheet = { 'Flash info':'Message,Du,Au\nMessage du tableur,,\n', Formulaire:csv() };
    const page = await open(browser, { time:'2027-01-05T09:33:00+01:00', sheet, settings:{ sheet:{ url:ID }, form:{ code:'rosa2027' }, weatherTips:false, countdown:{ ticker:false, events:[] } } });
    await page.waitForTimeout(1200);
    assert.deepStrictEqual((await ticker(page)).sort(), ['Case cochée', 'Message du tableur', 'Écrit oui']);
    assert.strictEqual(await page.textContent('#formWarn'), '📱 4 envois à valider');
    await page.click('#formWarn'); await page.waitForTimeout(300);
    const wait = () => page.$$eval('#formWait .fw-row b', (x) => x.map((e) => e.textContent));
    assert.deepStrictEqual(await wait(), ['Case vide', 'Sans réponse', '<i>Conseil</i> : Salle 4', 'Écrit bof']);
    const small = await page.$$eval('#formWait small', (x) => x.map((e) => e.textContent)); console.log('B.', small);
    assert(/Agenda · envoyé mar\. 5 janv\. à 08h16 · affichage : le jeu\. 7 janv\.$/.test(small[2]));
    assert(/écrivez oui ou non/.test(await page.textContent('#sheetIssues')) && !/rosa2027/.test(await page.textContent('.pane[data-pane="sheet"]')));
    await page.screenshot({ path:OUT + '202-validation.png' });
    // accord et refus dans la régie, gardés après une relance
    await page.click('#formWait .fw-row:nth-of-type(3) .btn-accent'); await page.waitForTimeout(200);
    assert((await ticker(page)).includes('Sans réponse'), 'affiché');
    await page.click('#formWait .fw-row .btn:not(.btn-accent)');
    assert.deepStrictEqual(await wait(), ['<i>Conseil</i> : Salle 4', 'Écrit bof']);
    await page.reload(); await page.waitForTimeout(1500);
    assert((await ticker(page)).includes('Sans réponse') && !(await ticker(page)).includes('Case vide'));
    assert.strictEqual(await page.textContent('#formWarn'), '📱 2 envois à valider');
    // la colonne du tableur passe avant la régie, et arrive en deux minutes
    rows[1][7] = 'TRUE'; rows[4][7] = 'non'; rows[7][7] = 'TRUE'; rows[8][7] = 'oui'; sheet.Formulaire = csv();
    await page.clock.runFor(125e3); await page.waitForTimeout(500);
    let t = await ticker(page); console.log('B. après le tableur :', t);
    assert(t.includes('Case vide') && t.includes('Écrit bof') && !t.includes('Sans réponse') && !(await page.isVisible('#formWarn')));
    await tab(page, 'sheet'); assert(/<i>Conseil<\/i>/.test(await page.textContent('#agPreview')) && !(await page.isVisible('#formColInfo')));
    // accord non demandé : tout passe, sauf refus et code faux
    rows.forEach((r) => { r[7] = ''; }); rows[3][7] = 'non'; sheet.Formulaire = csv();
    await page.clock.runFor(125e3); await page.waitForTimeout(500);
    assert(await page.isVisible('#formWarn'));
    await page.evaluate(() => document.getElementById('sFormApprove').click());
    await page.waitForTimeout(200); t = await ticker(page);
    assert(t.includes('Écrit bof') && !t.includes('Écrit non') && !t.includes('Mauvais code') && !(await page.isVisible('#formWarn')));
    await close(page);

    // sans colonne « Validé » : rien ne passe tout seul, et la page explique quoi ajouter
    const q = await open(browser, { time:'2027-01-05T09:33:00+01:00', sheet:{ 'Flash info':sheet['Flash info'], Formulaire:csv().split('\n').map((l) => l.replace(/,[^,]*$/, '')).join('\n') }, settings:{ sheet:{ url:ID }, form:{ code:'rosa2027' }, weatherTips:false, countdown:{ ticker:false, events:[] } } });
    await q.waitForTimeout(1200);
    assert.deepStrictEqual(await ticker(q), ['Message du tableur']);
    await tab(q, 'sheet'); assert(await q.isVisible('#formColInfo'));
    await close(q);
    console.log('B. validation : bonne');
  }

  // ---------- C. mode d'emploi, puis script Google, joué avec un faux tableur (Google n'est pas joignable d'ici)
  if (ONLY.includes('C')){
    const root = __dirname + '/../', page = await open(browser, { time:'2027-01-05T10:00:00+01:00' });
    const links = await page.$$eval('#helpSheet, .guideLink', (x) => x.map((a) => a.href.replace(/^.*\/raw\/main\//, '')));
    assert.deepStrictEqual([...new Set(links)].sort(), ['fiche-vitrine.pdf', 'mode-emploi-vitrine.pdf']);
    links.forEach((f) => assert(fs.readFileSync(root + f).subarray(0, 4).toString() === '%PDF' && fs.readFileSync(root + 'scripts/relais.py', 'utf8').includes("'" + f + "'"), f));
    await close(page);
    const run = (first) => {
      const cells = {}, log = { mails:[], alerts:[], triggers:[], boxes:[] };
      const K = (r, c) => r + ':' + c, width = () => Math.max(0, ...Object.keys(cells).filter((k) => cells[k] !== '').map((k) => +k.split(':')[1]));
      const sh = (name, url) => ({ name, getName(){ return this.name; }, setName(n){ this.name = n; }, getFormUrl:() => url, getLastColumn:width,
        getRange:(r, c, h, w) => ({ getSheet:() => form, getRow:() => r, getValues:() => [Array.from({ length:w || 1 }, (x, i) => cells[K(r, c + i)] || '')], getDisplayValue:() => cells[K(r, c)] || '', setValue(v){ cells[K(r, c)] = v; }, insertCheckboxes(){ log.boxes.push([r, c]); } }) });
      const form = sh('Réponses au formulaire 1', 'https://form'), other = sh('Flash info', null), sheets = first ? [other] : [other, form];
      if (!first) form.name = 'Formulaire';
      const ask = [], item = () => ({ setTitle(t){ ask.push(t); return this; }, setHelpText(){ return this; }, setRequired(){ return this; }, setChoiceValues(){ return this; } });
      const link = () => ['Horodateur'].concat(ask.length ? ask : ['Type', 'Message', 'Titre', 'Jour', 'Jusqu\'au', 'Code']).forEach((t, i) => { cells[K(1, i + 1)] = t; });
      if (!first) link();
      const book = { getSheetByName:(n) => sheets.find((s) => s.name === n) || null, getSheets:() => sheets, getId:() => 'ID', getUrl:() => 'https://tableur' };
      const trig = { forSpreadsheet(){ return trig; }, onFormSubmit(){ return trig; }, create(){ log.triggers.push({ getHandlerFunction:() => 'nouvelEnvoiTV' }); } };
      const G = {
        SpreadsheetApp:{ getActiveSpreadsheet:() => book, flush(){}, getUi:() => ({ alert:(m) => log.alerts.push(m) }) },
        FormApp:{ DestinationType:{ SPREADSHEET:1 }, create:() => ({ setDescription(){}, addMultipleChoiceItem:item, addParagraphTextItem:item, addTextItem:item, addDateItem:item, setDestination(){ sheets.unshift(form); link(); }, getPublishedUrl:() => 'https://envoyer' }) },
        ScriptApp:{ getProjectTriggers:() => log.triggers, newTrigger:(n) => { assert.strictEqual(n, 'nouvelEnvoiTV'); return trig; } },
        MailApp:{ sendEmail:(a, b, c) => log.mails.push([a, b, c]) }, Session:{ getEffectiveUser:() => ({ getEmail:() => 'proprietaire' }) } };
      const src = fs.readFileSync(__dirname + '/../source/ressources/formulaire.gs', 'utf8');
      const f = new Function(...Object.keys(G), src + '\nreturn { creerFormulaireTV, nouvelEnvoiTV };')(...Object.values(G));
      f.creerFormulaireTV(); f.creerFormulaireTV();   // deux fois : rien en double
      ['05/01/2027 08:12:33', B1, 'Réunion', '', '', '', 'secret'].forEach((v, i) => { cells[K(2, i + 1)] = v; });
      f.nouvelEnvoiTV({ range:form.getRange(2, 1), source:book });
      return { log, titles:Array.from({ length:width() }, (x, i) => cells[K(1, i + 1)]), name:form.name };
    };
    const B1 = 'Message dans le bandeau';
    for (const first of [true, false]){
      const r = run(first); console.log('C.', first ? 'création :' : 'déjà créé :', r.titles.join(' · '), '|', r.log.alerts[0].replace(/\n+/g, ' '));
      assert.deepStrictEqual(r.titles, ['Horodateur', 'Type', 'Message', 'Titre', 'Jour', 'Jusqu\'au', 'Code', 'Validé']);
      assert.strictEqual(r.name, 'Formulaire'); assert.strictEqual(r.log.triggers.length, 1);
      assert.deepStrictEqual(r.log.boxes, [[2, 8]]);
      assert(r.log.mails.length === 1 && r.log.mails[0][0] === 'proprietaire' && /Réunion/.test(r.log.mails[0][2]) && !/secret/.test(r.log.mails[0][2]));
      assert(first === /https:\/\/envoyer/.test(r.log.alerts[0]));
    }
  }

  console.log('ERREURS :', errors.length ? errors : 'aucune');
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
