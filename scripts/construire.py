#!/usr/bin/env python3
"""Fabrique vitrine.html (un seul fichier, autonome) à partir de source/.

- source/page.html : la page (HTML, styles, programme) ; c'est elle qu'on modifie ;
- source/ressources/ : logo, police, lecteur de PDF (pdf.js), vocabulaire,
  capitales, quiz, éphémérides, personnalités, métiers,
  questions de brevet, script du formulaire Google.

Usage : python3 scripts/construire.py             fabrique vitrine.html
        python3 scripts/construire.py --verifier  vérifie que vitrine.html correspond à source/
"""
import base64
import datetime
import gzip
import hashlib
import json
import os
import re
import sys
import zoneinfo

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RES = os.path.join(RACINE, 'source', 'ressources')
SORTIE = os.path.join(RACINE, 'vitrine.html')


def texte(*chemin):
    with open(os.path.join(RACINE, *chemin), encoding='utf-8') as f:
        return f.read()


def b64(nom, compresser=False):
    with open(os.path.join(RES, nom), 'rb') as f:
        data = f.read()
    if compresser:  # mtime=0 : résultat identique à chaque construction
        data = gzip.compress(data, 9, mtime=0)
    return base64.b64encode(data).decode('ascii')


def tableau(nom):
    lignes = json.loads(texte('source', 'ressources', nom))
    return '[\n    ' + ',\n    '.join(json.dumps(x, ensure_ascii=False) for x in lignes) + '\n  ]'


def assembler():
    page = texte('source', 'page.html')
    for marque, valeur in (
        ('__LOGO__', 'data:image/jpeg;base64,' + b64('logo.jpg')),
        ('__POLICE__', 'data:font/woff2;base64,' + b64('archivo-black.woff2')),
        ('__PDFJS__', b64('pdf.min.js', True)),
        ('__PDFWORKER__', b64('pdf.worker.min.js', True)),
        ('/*__VOCAB__*/[]', tableau('vocabulaire.json')),
        ('/*__CAPITALS__*/[]', tableau('capitales.json')),
        ('/*__QUIZ__*/[]', tableau('quiz.json')),
        ('/*__HISTORY__*/[]', tableau('ephemerides.json')),
        ('/*__PEOPLE__*/[]', tableau('personnalites.json')),
        ('/*__JOBS__*/[]', tableau('metiers.json')),
        ('/*__BREVET__*/[]', tableau('brevet.json')),
        ("/*__FORM__*/''", json.dumps(texte('source', 'ressources', 'formulaire.gs'), ensure_ascii=False)),
    ):
        if page.count(marque) != 1:
            sys.exit('source/page.html : « %s » attendu une fois, trouvé %d' % (marque, page.count(marque)))
        page = page.replace(marque, valeur)
    if page.count('__VERSION__') != 2:
        sys.exit('source/page.html : « __VERSION__ » attendu deux fois')
    return page


def main():
    page = assembler()
    empreinte = hashlib.sha1(page.encode('utf-8')).hexdigest()[:6]
    if '--verifier' in sys.argv:
        m = re.search(r'name="vitrine-version" content="([^"]+)"', texte('vitrine.html'))
        ok = m and m.group(1).endswith('-' + empreinte) and texte('vitrine.html') == page.replace('__VERSION__', m.group(1))
        print('vitrine.html est à jour.' if ok else 'vitrine.html ne correspond pas à source/ : lancez python3 scripts/construire.py')
        return 0 if ok else 1
    # numéro de version : date de construction (heure de Paris) + empreinte du contenu
    version = datetime.datetime.now(zoneinfo.ZoneInfo('Europe/Paris')).strftime('%Y%m%d-%H%M') + '-' + empreinte
    page = page.replace('__VERSION__', version)
    with open(SORTIE, 'w', encoding='utf-8') as f:
        f.write(page)
    print('vitrine.html : %d Ko, version %s' % (len(page.encode('utf-8')) // 1024, version))
    return 0


if __name__ == '__main__':
    sys.exit(main())
