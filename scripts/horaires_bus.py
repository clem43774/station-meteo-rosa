#!/usr/bin/env python3
"""Horaires prévus des bus autour du collège, pour la vitrine TV (sans clé).

Lancé chaque jour par .github/workflows/vitrine-bus.yml.

Source : offre horaires GTFS d'Île-de-France Mobilités (open data, sans clé),
publiée pour les 30 prochains jours. Le script garde les départs des arrêts
situés à moins de RAYON_KM du collège, pour les JOURS prochains jours, et les
écrit dans data/bus.json, que la page lit directement.

Format de data/bus.json :
  base     minutes UTC depuis 1970 au début du jour (heure de Paris)
  lignes   [{id, n (numéro), c (couleur), t (couleur du texte)}]
  dest     [destinations]
  arrets   {arrid: [m, ligne, dest, m, ligne, dest, ...]}  m = minutes depuis base
  zones    [{z (zdaid), n (nom), v (commune), a: [arrid, ...]}]  pour chercher un arrêt

Usage : python3 scripts/horaires_bus.py [fichier_gtfs.zip]
"""
import csv
import io
import json
import math
import os
import sys
import tempfile
import time
import urllib.parse
import urllib.request
import zipfile
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

GTFS_URL = ('https://data.iledefrance-mobilites.fr/explore/dataset/offre-horaires-tc-gtfs-idfm/'
            'files/a925e164271e4bca93433756d6a340d1/download/')
CENTRE = (48.598, 2.425)   # Lisses (mêmes coordonnées que la météo de la page)
RAYON_KM = 3
JOURS = 5                  # aujourd'hui + 4 jours (couvre un week-end sans mise à jour)
PARIS = ZoneInfo('Europe/Paris')
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'bus.json')


def telecharger(dest):
    for essai in range(4):
        try:
            req = urllib.request.Request(GTFS_URL, headers={'User-Agent': 'vitrine-college-rosa'})
            with urllib.request.urlopen(req, timeout=300) as r, open(dest, 'wb') as f:
                while True:
                    bloc = r.read(1 << 20)
                    if not bloc:
                        break
                    f.write(bloc)
            if zipfile.is_zipfile(dest):
                return
        except Exception as e:  # réseau capricieux : on réessaie
            print('téléchargement : ' + str(e), file=sys.stderr)
        time.sleep(10 * (essai + 1))
    raise RuntimeError('fichier GTFS indisponible')


def lire(z, nom):
    return csv.DictReader(io.TextIOWrapper(z.open(nom), encoding='utf-8-sig', newline=''))


def distance_km(lat1, lon1, lat2, lon2):
    p = math.pi / 180
    a = (math.sin((lat2 - lat1) * p / 2) ** 2
         + math.cos(lat1 * p) * math.cos(lat2 * p) * math.sin((lon2 - lon1) * p / 2) ** 2)
    return 12742 * math.asin(math.sqrt(a))


def noms_des_arrets(arrids):
    """Nom, commune et zone de chaque arrêt (open data IDFM « arrets »)."""
    zones = {}
    for i in range(0, len(arrids), 50):
        where = 'arrid in (%s)' % ','.join('"%s"' % a for a in arrids[i:i + 50])
        url = ('https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets/arrets/records'
               '?select=arrid,arrname,arrtown,zdaid&limit=100&where=' + urllib.parse.quote(where))
        req = urllib.request.Request(url, headers={'User-Agent': 'vitrine-college-rosa'})
        with urllib.request.urlopen(req, timeout=60) as r:
            for a in json.load(r)['results']:
                if a.get('zdaid'):
                    z = zones.setdefault(str(a['zdaid']), {'z': str(a['zdaid']), 'n': a['arrname'], 'v': a.get('arrtown') or '', 'a': []})
                    z['a'].append(str(a['arrid']))
    return sorted(zones.values(), key=lambda z: (z['v'], z['n']))


def extraire(chemin_zip, aujourd_hui):
    jours = [aujourd_hui + timedelta(days=i) for i in range(JOURS)]
    debut = datetime(aujourd_hui.year, aujourd_hui.month, aujourd_hui.day, tzinfo=PARIS)
    base = int(debut.timestamp() // 60)

    with zipfile.ZipFile(chemin_zip) as z:
        # 1. arrêts proches (identifiant « IDFM:<arrid> », comme l'open data IDFM)
        arrets = set()
        for s in lire(z, 'stops.txt'):
            sid = s['stop_id']
            if s.get('location_type', '0') not in ('', '0') or not sid.startswith('IDFM:') or not sid[5:].isdigit():
                continue
            try:
                if distance_km(CENTRE[0], CENTRE[1], float(s['stop_lat']), float(s['stop_lon'])) <= RAYON_KM:
                    arrets.add(sid)
            except ValueError:
                pass

        # 2. passages à ces arrêts (sans les terminus où l'on ne monte pas)
        passages = []
        with z.open('stop_times.txt') as f:
            lignes = io.TextIOWrapper(f, encoding='utf-8-sig', newline='')
            entete = next(csv.reader([next(lignes)]))
            i_trip, i_dep, i_arr = entete.index('trip_id'), entete.index('departure_time'), entete.index('arrival_time')
            i_stop, i_pick = entete.index('stop_id'), entete.index('pickup_type')
            i_head = entete.index('stop_headsign') if 'stop_headsign' in entete else None
            for ligne in lignes:
                champs = ligne.split(',')
                if len(champs) <= i_pick or champs[i_stop] not in arrets:
                    continue
                if '"' in ligne:
                    champs = next(csv.reader([ligne]))
                if champs[i_pick] == '1':
                    continue
                h = champs[i_dep] or champs[i_arr]
                if not h:
                    continue
                hh, mm = h.split(':')[:2]
                passages.append((champs[i_trip], int(hh) * 60 + int(mm), champs[i_stop][5:],
                                 champs[i_head] if i_head is not None else ''))
        courses = {p[0] for p in passages}

        # 3. courses : ligne, calendrier, destination
        info = {}
        for t in lire(z, 'trips.txt'):
            if t['trip_id'] in courses:
                info[t['trip_id']] = (t['route_id'], t['service_id'], t.get('trip_headsign', ''))
        services = {i[1] for i in info.values()}
        routes = {i[0] for i in info.values()}

        # 4. jours de circulation (on regarde aussi la veille : courses après minuit)
        utiles = [jours[0] - timedelta(days=1)] + jours
        actifs = {}
        noms_jours = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
        for c in lire(z, 'calendar.txt'):
            if c['service_id'] not in services:
                continue
            d0 = datetime.strptime(c['start_date'], '%Y%m%d').date()
            d1 = datetime.strptime(c['end_date'], '%Y%m%d').date()
            actifs[c['service_id']] = {j for j in utiles if d0 <= j <= d1 and c[noms_jours[j.weekday()]] == '1'}
        for c in lire(z, 'calendar_dates.txt'):
            if c['service_id'] not in services:
                continue
            j = datetime.strptime(c['date'], '%Y%m%d').date()
            if j not in utiles:
                continue
            s = actifs.setdefault(c['service_id'], set())
            if c['exception_type'] == '1':
                s.add(j)
            else:
                s.discard(j)

        lignes_info = {}
        for r in lire(z, 'routes.txt'):
            if r['route_id'] in routes:
                lignes_info[r['route_id']] = r

    # 5. assemblage
    id_ligne, liste_lignes = {}, []
    id_dest, liste_dest = {}, []
    par_arret = {}
    fin = base + JOURS * 1440
    vus = set()
    for trip, minutes, arret, tete in passages:
        if trip not in info:
            continue
        route, service, dest = info[trip]
        dest = (tete or dest or '').strip()
        for j in actifs.get(service, ()):
            # heure locale du jour de service j (peut dépasser 24:00)
            h = datetime(j.year, j.month, j.day, tzinfo=PARIS) + timedelta(minutes=minutes)
            m = int(h.timestamp() // 60) - base
            if m < 0 or base + m >= fin:
                continue
            cle = (arret, m, trip)
            if cle in vus:
                continue
            vus.add(cle)
            if route not in id_ligne:
                r = lignes_info.get(route, {})
                id_ligne[route] = len(liste_lignes)
                liste_lignes.append({
                    'id': route.split(':')[-1],
                    'n': r.get('route_short_name') or r.get('route_long_name') or route.split(':')[-1],
                    'c': '#' + (r.get('route_color') or '6B7280'),
                    't': '#' + (r.get('route_text_color') or 'FFFFFF'),
                })
            if dest not in id_dest:
                id_dest[dest] = len(liste_dest)
                liste_dest.append(dest)
            par_arret.setdefault(arret, []).append((m, id_ligne[route], id_dest[dest]))

    arrets_sortie = {}
    for arret in sorted(par_arret, key=int):
        plat = []
        for m, l, d in sorted(par_arret[arret]):
            plat += [m, l, d]
        arrets_sortie[arret] = plat
    return {
        'genere': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'source': "Île-de-France Mobilités — horaires prévus (GTFS open data)",
        'centre': list(CENTRE),
        'rayon_km': RAYON_KM,
        'jour': aujourd_hui.isoformat(),
        'jours': JOURS,
        'base': base,
        'lignes': liste_lignes,
        'dest': liste_dest,
        'arrets': arrets_sortie,
    }


def main():
    aujourd_hui = datetime.now(PARIS).date()
    if len(sys.argv) > 1:
        donnees = extraire(sys.argv[1], aujourd_hui)
    else:
        with tempfile.TemporaryDirectory() as tmp:
            chemin = os.path.join(tmp, 'gtfs.zip')
            telecharger(chemin)
            donnees = extraire(chemin, aujourd_hui)
    if not donnees['arrets']:
        raise SystemExit('aucun départ trouvé : fichier GTFS inattendu, data/bus.json conservé')
    try:
        donnees['zones'] = noms_des_arrets(sorted(donnees['arrets'], key=int))
    except Exception as e:  # facultatif : la page cherche d'abord sur le site d'IDFM
        print('noms des arrêts : %s' % e)
    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    with open(SORTIE, 'w', encoding='utf-8') as f:
        json.dump(donnees, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    nb = sum(len(v) // 3 for v in donnees['arrets'].values())
    print('%d arrêts, %d départs, %d lignes, %d octets'
          % (len(donnees['arrets']), nb, len(donnees['lignes']), os.path.getsize(SORTIE)))


if __name__ == '__main__':
    main()
