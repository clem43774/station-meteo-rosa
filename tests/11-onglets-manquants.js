// Tableur dont le 1er onglet n'est pas « Flash info » : Google renvoie le 1er onglet pour un nom absent.
const { chromium } = require('playwright');
const fs = require('fs');
const PHOTO = fs.readFileSync(__dirname + '/fichiers/photo-test.jpg');
const CORS = { 'access-control-allow-origin':'*', 'content-type':'text/csv; charset=utf-8' };
const CASES = {
  'seulement Affiches': [['Affiches', 'Titre,Texte,Image,Du,Au\nConcert,Texte de l\'affiche,https://img.example/a.jpg,,\n']],
  'seulement Galerie': [['Galerie', 'Image,Légende,Du,Au\nhttps://img.example/a.jpg,Photo,,\n']],
  'Affiches puis Flash': [['Affiches', 'Titre,Texte,Image\nConcert,Texte de l\'affiche,\n'], ['Flash info', 'Message,Du,Au\nVrai message,,\n']],
  'modèle complet': [['Flash info', 'Message,Du,Au\nVrai message,,\n'], ['Affiches', 'Titre,Texte\nConcert,Texte\n'], ['Galerie', 'Image,Légende\nhttps://img.example/a.jpg,Photo\n']],
  'Agenda en premier': [['Agenda', 'Date,Heure,Fin,Événement,Lieu\n20/12/2026,10:00,,Réunion,Salle 1\n'], ['Galerie', 'Image,Légende\nhttps://img.example/a.jpg,Photo\n']]
};
const ATTENDU = {
  'seulement Affiches': 'posters:1', 'seulement Galerie': 'gallery:1', 'Affiches puis Flash': 'flash:1 posters:1',
  'modèle complet': 'flash:1 posters:1 gallery:1', 'Agenda en premier': 'agenda:1 gallery:1'
};
(async () => {
  const browser = await chromium.launch();
  for (const [label, tabs] of Object.entries(CASES)){
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const h of ['api.open-meteo.com', 'site.api.espn.com', 'data.education.gouv.fr', 'data.iledefrance-mobilites.fr', 'raw.githubusercontent.com']) await page.route('**/' + h + '/**', (r) => r.abort());
    await page.route('**/img.example/**', (r) => r.fulfill({ contentType:'image/jpeg', body:PHOTO }));
    await page.route('**/docs.google.com/spreadsheets/d/**', (r) => {
      const name = new URL(r.request().url()).searchParams.get('sheet');
      const t = tabs.find((x) => x[0] === name) || tabs[0];
      r.fulfill({ headers:CORS, body:t[1] });
    });
    await page.goto('http://localhost:8765/vitrine.html');
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('rosaTv2Settings', JSON.stringify({ sleep:{ on:false }, autoPlay:false, sheet:{ url:'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit' } })); });
    await page.reload();
    await page.waitForTimeout(2500);
    const got = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('rosaTvSheet') || 'null'); return s ? Object.keys(s.tabs).filter((k) => s.tabs[k].ok).map((k) => k + ':' + s.tabs[k].rows.length).join(' ') : '—'; });
    console.log(label.padEnd(20), '→ onglets reconnus :', got, '| ERREURS :', errors.length ? errors : 'aucune');
    if (got !== ATTENDU[label] || errors.length){ console.log('FATAL attendu : ' + ATTENDU[label]); process.exitCode = 1; }
    await page.close();
  }
  await browser.close();
})();
