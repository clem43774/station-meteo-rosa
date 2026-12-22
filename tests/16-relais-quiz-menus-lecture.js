// Tour 8 : relais des données quand les sites sont bloqués, quiz, menus de la semaine, gros caractères.
const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('assert');
const ONLY = process.env.ONLY || 'ABC';
const OUT = __dirname + '/.sortie/', F = __dirname + '/fichiers/';
const PAGE = 'http://localhost:8765/vitrine.html';
const NOW = '2026-12-22T21:40:00+01:00';

async function open(browser, o){
  const ctx = await browser.newContext({ viewport: o.viewport || { width:1920, height:1080 }, timezoneId:'Europe/Paris', locale:'fr-FR', serviceWorkers:'block' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await ctx.route(/^https:/, (r) => r.abort());                 // réseau du collège : tout est bloqué
  await ctx.route('**/localhost:8765/data/**', (r) => {         // … sauf l'adresse de la page
    const n = r.request().url().split('/').pop(), v = (o.relay || {})[n];
    if (/\.png$/.test(n)) r.fulfill({ path:F + 'photo-test.jpg' });
    else if (v) r.fulfill({ json:v }); else r.fulfill({ status:404, body:'' });
  });
  await page.clock.install({ time:new Date(o.time) });
  await ctx.addInitScript((s) => {
    if (localStorage.getItem('rosaTvWizardDone')) return;
    localStorage.setItem('rosaTvWizardDone', '1');
    Object.keys(s).forEach((k) => localStorage.setItem(k, JSON.stringify(s[k])));
  }, Object.assign({ rosaTv2Settings:Object.assign({ sleep:{ on:false }, autoPlay:false, decor:'off' }, o.settings) }, o.store));
  await page.goto(PAGE);
  await page.waitForTimeout(700);
  return page;
}
const add = async (page, type) => { await page.evaluate((t) => document.querySelector('[data-special="' + t + '"]').click(), type); await page.waitForTimeout(500); };
const only = async (page, type) => {   // seule la diapo demandée reste dans la playlist
  await page.evaluate(() => document.querySelectorAll('[data-special]').forEach((b) => { if (b.textContent === 'Retirer') b.click(); }));
  await add(page, type); await page.waitForTimeout(900);
};
const svc = (page, re) => page.evaluate((src) => [...document.querySelectorAll('#svcList b')].map((b) => b.textContent + ' : ' + b.nextSibling.textContent).find((t) => new RegExp(src).test(t)), re.source);

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  if (ONLY.includes('A')){
    const maj = '2026-12-22T19:12:00Z';   // relevé de 20 h 12, il est 21 h 40
    const hours = [], temps = [];
    for (let h = 0; h < 24; h++){ hours.push('2026-12-22T' + String(h).padStart(2, '0') + ':00'); temps.push(h === 21 ? 2 : 9); }
    const D = ['2026-12-22', '2026-12-23', '2026-12-24'], rep = (v) => D.map(() => v);
    const meteo = { maj, meteo:{ current:{ temperature_2m:7, apparent_temperature:5, weather_code:3, wind_speed_10m:12, wind_gusts_10m:20, relative_humidity_2m:80, is_day:0 },
      hourly:{ time:hours, temperature_2m:temps, weather_code:hours.map(() => 61), precipitation_probability:hours.map(() => 30), is_day:hours.map(() => 0) },
      daily:{ time:D, weather_code:rep(61), temperature_2m_max:rep(9), temperature_2m_min:rep(1), precipitation_sum:rep(2), precipitation_probability_max:rep(60), uv_index_max:rep(1), wind_gusts_10m_max:rep(30), snowfall_sum:rep(0), sunrise:rep('2026-12-22T08:43'), sunset:rep('2026-12-22T16:56') } } };
    const l1 = JSON.parse(fs.readFileSync(F + 'relais-ligue1.json', 'utf8')); l1.maj = maj;
    // un match en cours au moment de la copie
    const jour = Object.keys(l1.jours).find((k) => l1.jours[k].events.length), ev = l1.jours[jour].events[0];
    (ev.status || ev.competitions[0].status).type = { state:'in', name:'STATUS_FIRST_HALF' };
    const bus = { genere:maj, base:Math.floor(Date.parse('2026-12-21T23:00:00Z') / 60e3), lignes:[{ id:'C1', n:'401', c:'#0055aa', t:'#ffffff' }], dest:['Gare d\'Évry'],
      arrets:{ 111:[1310, 0, 0, 1325, 0, 0] }, zones:[{ z:'9001', n:'Rosa Parks', v:'Lisses', a:['111'] }] };
    const vit = { genere:maj, vigilance:{ maj, periodes:[{ niveau:'orange', phenomene:'Vent violent', debut:'2026-12-22T18:00:00Z', fin:'2026-12-23T06:00:00Z' }] }, calendrier:{ periodes:[{ nom:'Vacances de Noël', debut:'2026-12-18T23:00:00Z', fin:'2027-01-03T23:00:00Z' }] } };
    const page = await open(browser, { time:NOW, relay:{ 'meteo.json':meteo, 'ligue1.json':l1, 'bus.json':bus, 'vitrine.json':vit } });
    await add(page, 'ligue1');
    await page.clock.runFor(4000); await page.waitForTimeout(1500);
    for (const re of [/Météo —/, /Ligue 1/, /Vigilance/]){ const t = await svc(page, re); console.log('A.', t); assert(/relais GitHub/.test(t)); }
    assert(/^Météo — Open-Meteo : 2 °C/.test(await svc(page, /Météo —/)), 'température de l\'heure actuelle');
    await page.waitForTimeout(800);
    const slide = await page.textContent('.l1-slide');
    console.log('A. en-tête Ligue 1 :', /Mis à jour[^·]{0,12}\d\d:\d\d/.exec(slide)[0], '| match en cours daté :', /à 20:12/.test(slide.replace(/Mis à jour à 20:12/, '')));
    assert(/à 20:12/.test(slide.replace(/Mis à jour à 20:12/, '')));
    const logos = await page.$$eval('.l1-slide img', (i) => i.map((x) => x.src));
    assert(logos.length && logos.every((u) => u.startsWith('http://localhost:8765/data/logos/')));
    await page.screenshot({ path:OUT + '160-ligue1-relais.png' });
    // bus : recherche et horaires sans le site d'IDFM
    await page.evaluate(() => { document.getElementById('busQuery').value = 'lisses'; document.getElementById('busSearch').click(); });
    for (let i = 0; i < 8; i++){ await page.clock.runFor(800); await page.waitForTimeout(120); }
    const found = await page.textContent('#busResults'); console.log('A. arrêts trouvés :', found);
    assert(/Rosa Parks/.test(found));
    await page.evaluate(() => document.querySelector('#busResults button').click());
    for (let i = 0; i < 12; i++){ await page.clock.runFor(800); await page.waitForTimeout(120); }
    await only(page, 'bus'); await page.clock.runFor(1000); await page.waitForTimeout(600);
    const b = await page.textContent('.media'); console.log('A. bus :', b.slice(0, 120));
    assert(/401/.test(b));
    // vigilance affichée : elle ne cache aucun titre, et rien ne déborde, en taille normale ou en gros caractères
    await page.evaluate(() => document.body.classList.add('tv')); await page.setViewportSize({ width:1920, height:1081 }); await page.waitForTimeout(300);
    for (const far of [false, true]){
      if (far) await page.evaluate(() => document.getElementById('sFar').click());
      for (const t of ['ligue1', 'weather', 'bus', 'quiz']){
        await only(page, t); await page.clock.runFor(8000); await page.waitForTimeout(700);
        const r = await page.evaluate(() => {
          const a = document.getElementById('alertCard').getBoundingClientRect(), l = [...document.querySelectorAll('.slide-html')].pop();
          const h = l.querySelector('.l1-title, .cs-title, .qz-head, .bus-title') || l.firstElementChild, t = h.getBoundingClientRect(), box = l.getBoundingClientRect();
          // lignes plus basses que leur texte, ou contenu sous le bandeau
          const low = [...l.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim() && e.getBoundingClientRect().bottom > box.bottom + 1).length;
          const rows = [...l.querySelectorAll('.l1-row:not(.hdr), .l1-match')].filter((e) => e.scrollHeight > e.clientHeight + 2).length;
          return { alerte:Math.round(a.bottom), titre:Math.round(t.top), dessous:low, tassees:rows };
        });
        console.log('A.', far ? 'gros' : 'normal', t, r);
        await page.screenshot({ path:OUT + '165-' + t + (far ? '-gros' : '') + '.png' });
        assert(r.alerte > 0 && r.titre >= r.alerte - 1 && !r.dessous && !r.tassees, t + ' : titre caché ou texte coupé');
      }
    }
    // copie trop vieille : la météo n'est pas affichée comme actuelle
    const old = await open(browser, { time:NOW, relay:{ 'meteo.json':Object.assign({}, meteo, { maj:'2026-12-22T08:00:00Z' }) } });
    await old.clock.runFor(4000); await old.waitForTimeout(800);
    const o = await svc(old, /Météo —/); console.log('A. copie de 9 h, à 21 h 40 :', o);
    assert(/connexion impossible/.test(o));
    errors.push(...page.errors, ...old.errors);
  }

  if (ONLY.includes('B')){
    const plats = ['Émincé de dinde à la crème et aux champignons', 'Lasagnes végétariennes', 'Poisson pané, citron', 'Couscous poulet et merguez', 'Steak haché sauce au poivre'];
    const week = {};
    ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'].forEach((d, i) => { if (d !== 'mercredi') week[d] = { entree:'Carottes râpées vinaigrette', plat:plats[i], dessert:'Yaourt aux fruits rouges' }; });
    const store = { rosaTvCanteenWeeks:{ '2026-12-14':week, '2026-12-21':{ lundi:week.lundi, mardi:week.mardi } } };
    const page = await open(browser, { time:'2026-12-15T10:00:00+01:00', store });
    await only(page, 'weekmenu');
    const days = () => page.$$eval('.wm-day', (d) => d.map((x) => x.querySelector('.wm-name').textContent + (x.className.includes('today') ? '*' : '')));
    console.log('B. menus :', await page.textContent('.wm-slide .cs-head'), await days());
    assert.deepStrictEqual(await days(), ['Lundi 14', 'Mardi 15*', 'Jeudi 17', 'Vendredi 18']);
    await page.screenshot({ path:OUT + '161-semaine.png' });

    // quiz : trois questions, réponse cachée puis montrée, questions du collège
    await only(page, 'quiz');
    const quiz = () => page.evaluate(() => { const l = [...document.querySelectorAll('.quiz-slide')].pop(); return { q:l.querySelector('.qz-q').textContent, sub:l.querySelector('.qz-sub').textContent, n:l.querySelectorAll('.qz-a').length, good:l.querySelector('.good .qz-t').textContent, shown:l.classList.contains('reveal') }; });
    let z = await quiz(); console.log('B. quiz :', z); assert(!z.shown && z.n === 4);
    await page.screenshot({ path:OUT + '162-quiz.png' });
    await page.clock.runFor(12500); await page.waitForTimeout(900);
    assert((await quiz()).shown);
    await page.screenshot({ path:OUT + '163-quiz-reponse.png' });
    const seen = new Set([z.q]);
    for (let i = 0; i < 2; i++){ await page.clock.runFor(2000); await only(page, 'quiz'); seen.add((await quiz()).q); }
    assert.strictEqual(seen.size, 3);
    await page.evaluate(() => { const t = document.getElementById('sQuizOwn'); t.value = 'Qui a donné son nom au collège ? ; Rosa Luxemburg ; Rosa Bonheur\nligne incomplète'; t.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(200);
    console.log('B.', await page.evaluate(() => document.getElementById('quizInfo').textContent));
    await page.reload(); await page.waitForTimeout(700);
    for (let i = 0; i < 4; i++){ await page.clock.runFor(2000); await only(page, 'quiz'); z = await quiz(); if (/collège/.test(z.sub)) break; }
    console.log('B. question du collège :', z); assert(z.good === 'Rosa Luxemburg' && z.n === 2);

    // toutes les questions tiennent à l'écran, sans exception
    const bank = JSON.parse(fs.readFileSync(__dirname + '/../source/ressources/quiz.json', 'utf8'));
    const bad = await page.evaluate((all) => {
      const l = [...document.querySelectorAll('.quiz-slide')].pop(), out = [], grid = l.querySelector('.qz-grid');
      while (grid.children.length < 4) grid.appendChild(grid.children[0].cloneNode(true));
      all.forEach((q) => {
        const qq = l.querySelector('.qz-q'); qq.textContent = q[1]; qq.className = 'qz-q' + (q[1].length > 70 ? ' long' : '');
        l.querySelectorAll('.qz-t').forEach((t, i) => { t.textContent = q[2 + i]; });
        const info = l.querySelector('.qz-info'); info.textContent = '💡 ' + q[6];
        if (l.scrollHeight > l.clientHeight + 1 || info.offsetHeight > l.querySelector('.qz-foot').offsetHeight + 1) out.push(q[1]);
      });
      return out;
    }, bank);
    console.log('B. questions qui débordent :', bad.length ? bad : 'non'); assert.strictEqual(bad.length, 0);

    // gros caractères
    const sizes = () => page.evaluate(() => ['.bar-date', '.wx-place', '.ticker-copy'].map((s) => { const e = document.querySelector(s); return e ? Math.round(parseFloat(getComputedStyle(e).fontSize)) : 0; }));
    const s1 = await sizes();
    await page.evaluate(() => document.getElementById('sFar').click()); await page.waitForTimeout(400);
    const s2 = await sizes(); console.log('B. gros caractères :', s1, '→', s2); assert(s2[0] > s1[0]);
    await only(page, 'weekmenu'); await page.screenshot({ path:OUT + '164-semaine-gros.png' });
    errors.push(...page.errors);

    // vendredi 14 h 30 : la semaine d'après
    const fri = await open(browser, { time:'2026-12-18T14:30:00+01:00', store });
    await only(fri, 'weekmenu');
    console.log('B. vendredi 14 h 30 :', await fri.textContent('.wm-slide .cs-head')); assert(/21 décembre/.test(await fri.textContent('.wm-slide .cs-head')));
    errors.push(...fri.errors);
  }
  if (ONLY.includes('C')){
    // le direct passe toujours avant la copie, et la copie ne remplace jamais plus récent qu'elle
    const src = JSON.parse(fs.readFileSync(F + 'relais-ligue1.json', 'utf8'));
    const jour = Object.keys(src.jours).find((k) => src.jours[k].events.length);
    const mk = (state, score) => { const d = JSON.parse(JSON.stringify(src)), ev = d.jours[jour].events[0], c = ev.competitions[0];
      (ev.status || c.status).type = { state, name:'STATUS_FIRST_HALF' }; (ev.status || c.status).displayClock = "37'"; c.competitors.forEach((x) => { x.score = String(score); }); return d; };
    const direct = mk('in', 3), copie = mk('in', 1); copie.maj = '2026-12-22T19:12:00Z';
    const page = await open(browser, { time:NOW, relay:{ 'ligue1.json':copie } });
    let up = true, calls = 0;
    await page.context().route('**/site.api.espn.com/**', (r) => {
      if (!up) return r.abort();
      calls++;
      const u = r.request().url(), m = /dates=(\d{8})/.exec(u);
      r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, json: /standings/.test(u) ? direct.classement : m ? (direct.jours[m[1]] || { events:[] }) : direct.calendrier });
    });
    const run = async (ms) => { for (let t = 0; t < ms; t += 5000){ await page.clock.runFor(5000); await page.waitForTimeout(40); } await page.waitForTimeout(300); };
    const l1 = () => page.textContent('.l1-slide');
    await add(page, 'ligue1'); await run(10000);
    let t = await l1(); console.log('C. en direct :', /37'/.test(t), '| score 3 - 3 :', /3\s*-\s*3/.test(t)); assert(/37'/.test(t) && /3\s*-\s*3/.test(t));
    const c0 = calls; await run(130000);
    console.log('C. requêtes en 2 min 10 de match :', calls - c0); assert(calls - c0 >= 2);
    up = false; await page.evaluate(() => document.getElementById('svcTestBtn').click()); await run(30000);
    t = await l1(); console.log('C. coupure : score du direct gardé :', /3\s*-\s*3/.test(t), '|', await svc(page, /Ligue 1/));
    assert(/3\s*-\s*3/.test(t) && !/à 20:12/.test(t));
    errors.push(...page.errors);
    // site bloqué à l'ouverture, puis autorisé : retour au direct en 2 minutes
    const p2 = await open(browser, { time:NOW, relay:{ 'ligue1.json':copie } });
    let ok = false;
    await p2.context().route('**/site.api.espn.com/**', (r) => { if (!ok) return r.abort(); const u = r.request().url(), m = /dates=(\d{8})/.exec(u);
      r.fulfill({ headers:{ 'access-control-allow-origin':'*' }, json: /standings/.test(u) ? direct.classement : m ? (direct.jours[m[1]] || { events:[] }) : direct.calendrier }); });
    const run2 = async (ms) => { for (let x = 0; x < ms; x += 5000){ await p2.clock.runFor(5000); await p2.waitForTimeout(40); } await p2.waitForTimeout(300); };
    await add(p2, 'ligue1'); await run2(15000);
    t = await p2.textContent('.l1-slide'); assert(/à 20:12/.test(t));
    ok = true; await run2(130000);
    t = await p2.textContent('.l1-slide'); console.log('C. retour au direct :', /37'/.test(t), '|', await svc(p2, /Ligue 1/)); assert(/37'/.test(t) && !/relais/.test(await svc(p2, /Ligue 1/)));
    errors.push(...p2.errors);
  }
  console.log('ERRORS:', errors.length ? errors : 'none');
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
