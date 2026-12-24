// Tour 9 : menus du mois collés, modèles d'affiches, clubs, coin CDI, éphéméride, personnalité de la semaine.
const { chromium } = require('playwright');
const assert = require('assert');
const ONLY = process.env.ONLY || 'AB';
const OUT = __dirname + '/.sortie/', PAGE = 'http://localhost:8765/vitrine.html';

async function open(browser, o){
  const ctx = await browser.newContext({ viewport:{ width:1920, height:1080 }, timezoneId:'Europe/Paris', locale:'fr-FR', serviceWorkers:'block' });
  const page = await ctx.newPage();
  page.errors = []; page.dialogs = []; page.answer = true;
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('dialog', (d) => { page.dialogs.push(d.message()); return page.answer ? d.accept() : d.dismiss(); });
  await ctx.route(/^https:/, (r) => {
    const m = /docs\.google\.com\/.*[?&]sheet=([^&]+)/.exec(r.request().url()), n = m && decodeURIComponent(m[1]);
    const t = m && (o.sheet || {});
    if (t) return r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, contentType:'text/csv', body:t[n] || Object.values(t)[0] || '' });
    if (/couverture/.test(r.request().url())) return r.fulfill({ path:__dirname + '/fichiers/photo-test.jpg' });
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
const add = async (page, type) => { await page.evaluate((t) => document.querySelector('[data-special="' + t + '"]').click(), type); await page.waitForTimeout(500); };
const only = async (page, type) => {
  await page.evaluate(() => document.querySelectorAll('[data-special]').forEach((b) => { if (b.textContent === 'Retirer') b.click(); }));
  await add(page, type); await page.waitForTimeout(900);
};
const overflow = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect();
  return [...e.querySelectorAll('*')].filter((x) => { const b = x.getBoundingClientRect(); return b.width && (b.bottom > r.bottom + 2 || b.right > r.right + 2 || b.top < r.top - 2); }).length; }, sel);

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  if (ONLY.includes('A')){
    const page = await open(browser, { time:'2026-12-22T10:00:00+01:00' });
    await page.evaluate(() => { document.getElementById('settingsBtn').click(); document.querySelector('[data-tab="canteen"]').click(); });
    const read = async (txt) => {
      await page.fill('#miText', txt);
      await page.click('#miRead');
      return page.evaluate(() => ({ days:[...document.querySelectorAll('#miResult .mi-day')].map((d) => [...d.children].filter((x) => x.tagName !== 'SMALL').map((x) => x.textContent).join(' | ')), warns:[...document.querySelectorAll('#miResult .warn')].map((x) => x.textContent) }));
    };
    let R = await read('MENUS DE JANVIER 2027\nSemaine du 4 au 8 janvier 2027\n\nLundi 4 janvier\nCarottes râpées\nPoulet rôti\nHaricots verts\nYaourt\nPomme\n\nMardi 5\n- Œuf mayonnaise\n- Lasagnes\n- Compote\n\nMercredi : férié\nJEUDI 7 JANVIER 2027 : Potage / Poisson pané / Emmental / Éclair\nvendredi\nEntrée : Salade verte\nPlat : Couscous\nGarniture : Semoule\nDessert : Clémentine\nMenus susceptibles de modifications');
    console.log('A. texte :', R);
    assert.deepStrictEqual(R.days, ['Lundi 4 janvier 2027 | 🥗 Carottes râpées | 🍲 Poulet rôti, Haricots verts | 🍰 Yaourt · Pomme', 'Mardi 5 janvier 2027 | 🥗 Œuf mayonnaise | 🍲 Lasagnes | 🍰 Compote',
      'Jeudi 7 janvier 2027 | 🥗 Potage | 🍲 Poisson pané | 🍰 Emmental · Éclair', 'Vendredi 8 janvier 2027 | 🥗 Salade verte | 🍲 Couscous, Semoule | 🍰 Clémentine']);
    // un jour par colonne, copié d'un tableur ou de Word, deux semaines à la suite
    R = await read('\tLundi 11/01\tMardi 12/01\tMercredi 13/01\nEntrée\tBetteraves\t"Taboulé\nou soupe"\t\nPlat\tSteak haché\tCurry de légumes\tPizza\nGarniture\tFrites\tRiz\t\nFromage\tComté\t\tBrie\nDessert\tPoire\tFlan\tKiwi\n\tLundi 18/01\tMardi 19/01\tMercredi 20/01\nPlat\tRôti\tQuiche\tPâtes');
    console.log('A. colonnes :', R);
    assert.strictEqual(R.days.length, 6);
    assert.strictEqual(R.days[0], 'Lundi 11 janvier 2027 | 🥗 Betteraves | 🍲 Steak haché, Frites | 🍰 Comté · Poire');
    assert.strictEqual(R.days[1], 'Mardi 12 janvier 2027 | 🥗 Taboulé, ou soupe | 🍲 Curry de légumes, Riz | 🍰 Flan');
    // un jour par ligne, puis tableau avec titres de colonnes
    R = await read('Lundi 1er février\tRadis\tGratin\tOrange\nMardi 2 février\tEndives\tChili\tMousse au chocolat');
    assert.deepStrictEqual(R.days, ['Lundi 1er février 2027 | 🥗 Radis | 🍲 Gratin | 🍰 Orange', 'Mardi 2 février 2027 | 🥗 Endives | 🍲 Chili | 🍰 Mousse au chocolat']);
    R = await read('Date\tEntrée\tPlat\tAccompagnement\tDessert\n08/02/2027\tSalade\tDinde\tPurée\tBanane');
    assert.deepStrictEqual(R.days, ['Lundi 8 février 2027 | 🥗 Salade | 🍲 Dinde, Purée | 🍰 Banane']);
    // jours sans date sur deux semaines, date fausse, texte sans menu, PDF mélangé
    R = await read('Lundi\nSoupe\nPâtes\nFruit\nVendredi\nPoisson\nLundi\nOmelette');
    console.log('A. sans date :', R);
    assert(/^Lundi 21 décembre/.test(R.days[0]) && /^Vendredi 25/.test(R.days[1]) && /^Lundi 28 décembre 2026 \| 🍲 Omelette/.test(R.days[2]) && R.warns.length === 1);
    R = await read('Lundi 5 janvier 2027\nSoupe\nPâtes\nFruit'); console.log('A. date fausse :', R.warns); assert(/est un mardi, pas un lundi/.test(R.warns[0]));
    R = await read('Bonjour, voici le menu.'); assert(!R.days.length && /Aucun menu reconnu/.test(R.warns.join()));
    R = await read('Lundi 4 Mardi 5 Mercredi 6 Jeudi 7\nCarottes Soupe Radis'); console.log('A. PDF mélangé :', R.warns); assert(!R.days.length && /même ligne/.test(R.warns.join()));
    // enregistrement, relecture dans l'éditeur, remplacement signalé
    await read('Lundi 4 janvier\nCarottes râpées\nPoulet rôti\nPomme\nMardi 5 janvier\nSoupe\nPizza\nFlan');
    await page.screenshot({ path:OUT + '171-menus-colles.png' });
    await page.click('#miSave'); await page.clock.runFor(1000);
    const w = await page.evaluate(() => [JSON.parse(localStorage.getItem('rosaTvCanteenWeeks')), document.getElementById('weekLabel').textContent, document.getElementById('cm-mardi-plat').value]);
    console.log('A. enregistré :', JSON.stringify(w)); assert(w[0]['2027-01-04'].lundi.plat === 'Poulet rôti' && w[2] === 'Pizza');
    await read('Lundi 4 janvier\nAutre plat'); assert(/Remplacera/.test(await page.textContent('#miResult')));

    // modèles d'affiches
    await page.evaluate(() => document.getElementById('posterBtn').click()); await page.waitForTimeout(300);
    const pick = (n) => page.evaluate((x) => [...document.querySelectorAll('#pModels button')].find((b) => b.textContent.includes(x)).click(), n);
    await pick('Réunion'); await pick('Club');   // changer de modèle sans rien avoir écrit : pas de question
    assert.strictEqual(page.dialogs.length, 0);
    assert.strictEqual(await page.evaluate(() => { const a = document.activeElement; return a.value.slice(a.selectionStart, a.selectionEnd); }), '[nom]');
    await page.keyboard.type('échecs');
    assert.strictEqual(await page.inputValue('#pTitle'), 'Rejoins le club échecs !');
    await page.screenshot({ path:OUT + '172-modeles.png' });
    page.answer = false;
    await pick('Bravo'); assert(/Remplacer/.test(page.dialogs[0])); assert.strictEqual(await page.inputValue('#pTitle'), 'Rejoins le club échecs !');
    await page.click('#posterSave'); console.log('A. modèle incomplet :', page.dialogs[1]); assert(/\[jours\]/.test(page.dialogs[1]) && await page.isVisible('#posterSave'));
    await page.fill('#pText', 'Tous les mardis à 12 h 30'); await page.fill('#pFoot', 'Salle 14');
    await page.click('#posterSave'); await page.waitForTimeout(400);
    assert(page.dialogs.length === 2 && !(await page.isVisible('#posterSave')));
    errors.push(...page.errors);
  }

  if (ONLY.includes('B')){
    const S = { clubs:{ own:'Mardi ; Club échecs ; 12h30-13h20 ; 14 ; Débutants bienvenus\ntous les jours ; Aide aux devoirs ; 13h ; CDI\nblabla\nJeudi ; Chorale' }, cdi:{ own:'Coup de cœur ; Le Petit Prince ; Antoine de Saint-Exupéry ; Un livre court et très beau. ; Léa, 5eB' } };
    const page = await open(browser, { time:'2027-01-05T10:00:00+01:00', settings:Object.assign({ autoReload:false }, S) });   // un mardi de cours
    await add(page, 'clubs'); await page.waitForTimeout(800);
    let t = await page.textContent('.cl-slide'); console.log('B. clubs :', t);
    assert(/d'aujourd'hui/.test(t) && /échecs12h30-13h20 · Salle 14Débutants/.test(t) && /13h · CDI/.test(t) && !/Chorale/.test(t));
    assert(/3 club\(s\) reconnu\(s\) · 1 ligne/.test(await page.textContent('#clubsInfo')));
    await page.screenshot({ path:OUT + '173-clubs.png' });
    await page.clock.runFor(1000); await page.clock.setFixedTime(new Date('2027-01-06T15:00:00+01:00'));   // mercredi 15 h → clubs du jeudi
    await only(page, 'clubs'); t = await page.textContent('.cl-slide'); console.log('B. la veille :', t); assert(/de demain/.test(t) && /Chorale/.test(t));
    await page.clock.setFixedTime(new Date('2027-01-08T15:00:00+01:00'));   // vendredi → lundi
    await only(page, 'clubs'); assert(/de lundi/.test(await page.textContent('.cl-slide')));
    await only(page, 'cdi'); t = await page.textContent('.cdi-page'); console.log('B. CDI :', t); assert(/Coup de cœur/.test(t) && /Proposé par Léa, 5eB/.test(t));
    await page.screenshot({ path:OUT + '174-cdi.png' });
    await page.clock.setFixedTime(new Date('2027-01-15T10:00:00+01:00'));   // deux événements ce jour-là
    await only(page, 'onthisday'); t = await page.textContent('.otd-slide'); console.log('B. éphéméride :', t); assert(/un 15 janvier/.test(t) && /1919il y a 108 ans/.test(t) && /1929/.test(t));
    await page.screenshot({ path:OUT + '175-ephemeride.png' });
    await page.clock.setFixedTime(new Date('2027-01-04T10:00:00+01:00'));
    await only(page, 'person'); t = await page.textContent('.per-slide'); console.log('B. personnalité :', t); assert(/Rosa Luxemburg/.test(t)); assert.strictEqual(await overflow(page, '.per-slide'), 0);
    await page.screenshot({ path:OUT + '176-personnalite.png' });
    await page.clock.setFixedTime(new Date('2027-01-11T10:00:00+01:00'));
    await only(page, 'person'); assert(/Marie Curie/.test(await page.textContent('.per-slide')));
    // aucune personnalité ni aucune date ne déborde, même en gros caractères avec une alerte en haut de l'écran
    await page.evaluate(() => document.querySelector('.frame').classList.add('far', 'has-alert'));
    let bad = [];
    for (let k = 0; k < 42; k++){
      await page.clock.setFixedTime(new Date(Date.UTC(2027, 0, 4 + 7 * k, 9)));
      await page.evaluate(() => { const b = document.querySelector('[data-special="person"]'); b.click(); b.click(); }); await page.waitForTimeout(60);
      if (await overflow(page, '.per-slide')) bad.push(await page.textContent('.per-name'));
    }
    console.log('B. personnalités qui débordent :', bad.length ? bad : 'aucune'); assert(!bad.length);
    errors.push(...page.errors);

    // onglets « Clubs » et « CDI » du tableur, dates, couverture, tableur dont un onglet manque
    const p2 = await open(browser, { time:'2027-01-05T10:00:00+01:00', settings:{ sheet:{ url:'https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz1234/edit' } }, sheet:{
      'Flash info':'"Message","Du","Au"\n"Bonjour","",""',
      'Clubs':'"Jour","Club","Heure","Salle","Détail","Du","Au"\n"lundi au jeudi","Théâtre","12:30:00","Salle polyvalente","","",""\n"mardi","Ancien club","","","","01/09/2026","18/12/2026"',
      'CDI':'"Rubrique","Titre","Auteur","Avis","Proposé par","Image","Du","Au"\n"Nouveauté","Le Tour du monde en quatre-vingts jours","Jules Verne","À lire.","","https://exemple.fr/couverture.jpg","",""\n"Livre de la semaine","Croc-Blanc","Jack London","","","","",""' } });
    await p2.clock.runFor(3000); await p2.waitForTimeout(1200);
    await add(p2, 'clubs'); await p2.waitForTimeout(700); t = await p2.textContent('.cl-slide'); console.log('B. tableur, clubs :', t); assert(/Théâtre12h30 · Salle polyvalente/.test(t) && !/Ancien/.test(t));
    await only(p2, 'cdi'); await p2.waitForTimeout(600);
    const c = await p2.evaluate(() => [document.querySelectorAll('.cdi-page').length, document.querySelectorAll('.cdi-cover.pic').length, document.querySelector('.cdi-page').textContent]); console.log('B. tableur, CDI :', c);
    assert(c[0] === 2 && c[1] === 1 && /Nouveauté/.test(c[2]));
    await p2.screenshot({ path:OUT + '177-cdi-tableur.png' });
    errors.push(...p2.errors);
  }
  console.log('ERRORS:', errors.length ? errors : 'none');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
