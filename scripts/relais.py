#!/usr/bin/env python3
"""Prépare le site publié sur GitHub Pages : la page, et un « relais » des données.

Le réseau du collège peut bloquer les sites de météo ou de sport. Ce script copie
leurs réponses à côté de la page : si un site est bloqué, la page lit la copie, à la
même adresse qu'elle. Un seul site est alors à autoriser.

Lancé par .github/workflows/vitrine-site.yml. Dossier produit :
  vitrine.html, sw.js, index.html (renvoie vers la page)
  data/vitrine.json   vigilance, vacances, agenda
  data/bus.json       horaires des bus (s'ils ont été publiés)
  data/meteo.json     {maj, meteo}     réponse d'Open-Meteo
  data/ligue1.json    {maj, classement, calendrier, jours}   réponses d'ESPN allégées
  data/logos/*.png    logos des équipes

Usage : python3 scripts/relais.py <dossier de sortie> [bus.json]
"""
import json
import os
import re
import shutil
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE = 'https://clem43774.github.io/station-meteo-rosa/'   # version déjà publiée (secours)
METEO = ('https://api.open-meteo.com/v1/forecast?latitude=48.598&longitude=2.425'
         '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,relative_humidity_2m,is_day'
         '&hourly=temperature_2m,weather_code,precipitation_probability,is_day'
         '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,'
         'uv_index_max,wind_gusts_10m_max,snowfall_sum,sunrise,sunset&timezone=Europe%2FParis&forecast_days=6')
ESPN_CLASSEMENT = 'https://site.api.espn.com/apis/v2/sports/soccer/fra.1/standings'
ESPN_MATCHS = 'https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard'
ESPN_LOGO = 'https://a.espncdn.com/combiner/i?img=/i/teamlogos/soccer/500/%s.png&h=120&w=120'
# parties lourdes et inutiles à la page
INUTILES = {'links', 'geoBroadcasts', 'broadcasts', 'details', 'leaders', 'odds', 'headlines', 'notes', 'tickets',
            'venue', 'venues', 'statistics', 'highlights', 'athletes', 'format', 'uid', 'guid', 'note'}


def lire(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'vitrine-college-rosa'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def lire_json(url):
    return json.loads(lire(url).decode('utf-8'))


def alleger(x, logos):
    """Retire l'inutile et remplace l'adresse des logos par celle de leur copie."""
    if isinstance(x, list):
        return [alleger(v, logos) for v in x]
    if isinstance(x, dict):
        return {k: alleger(v, logos) for k, v in x.items() if k not in INUTILES}
    if isinstance(x, str):
        m = re.search(r'/teamlogos/soccer/500(?:-dark)?/(\d+)\.png', x)
        if m:
            logos.add(m.group(1))
            return '@relais/logos/%s.png' % m.group(1)
    return x


def journees(calendrier, aujourd_hui):
    """Dates de la journée en cours (ou de la dernière jouée) et de la suivante, comme la page."""
    dates = sorted({str(d.get('startDate', '') if isinstance(d, dict) else d)[:10] for d in calendrier or []})
    dates = [d for d in dates if re.fullmatch(r'\d{4}-\d\d-\d\d', d)]
    groupes = []
    for d in dates:
        if groupes and date.fromisoformat(d) - date.fromisoformat(groupes[-1][-1]) <= timedelta(days=1):
            groupes[-1].append(d)
        else:
            groupes.append([d])
    passes = [i for i, g in enumerate(groupes) if g[0] <= aujourd_hui]
    i = passes[-1] if passes else -1
    return (groupes[i] if i >= 0 else []) + (groupes[i + 1] if i + 1 < len(groupes) else [])


def meteo(dossier):
    d = lire_json(METEO)
    if not isinstance((d.get('current') or {}).get('temperature_2m'), (int, float)):
        raise ValueError('réponse incomplète')
    return {'meteo': d}


def ligue1(dossier):
    logos = set()
    classement = alleger(lire_json(ESPN_CLASSEMENT), logos)
    if not classement.get('children') and not classement.get('standings'):
        raise ValueError('classement vide')
    matchs = alleger(lire_json(ESPN_MATCHS), logos)
    ligues = matchs.get('leagues') or [{}]
    jours = {}
    for j in journees(ligues[0].get('calendar'), datetime.now(timezone.utc).date().isoformat()):
        cle = j.replace('-', '')
        d = alleger(lire_json(ESPN_MATCHS + '?dates=' + cle), logos)
        jours[cle] = {'events': d.get('events', [])}
    os.makedirs(os.path.join(dossier, 'logos'), exist_ok=True)
    for n in sorted(logos):
        try:
            with open(os.path.join(dossier, 'logos', n + '.png'), 'wb') as f:
                f.write(lire(ESPN_LOGO % n))
        except OSError as e:   # un logo manquant n'empêche rien
            print('logo %s : %s' % (n, e))
    return {'classement': classement, 'calendrier': matchs, 'jours': jours}


def main(args):
    sortie = args[0]
    dossier = os.path.join(sortie, 'data')
    os.makedirs(dossier, exist_ok=True)
    for f in ('vitrine.html', 'sw.js', 'fiche-vitrine.pdf', 'mode-emploi-vitrine.pdf'):
        shutil.copy(os.path.join(RACINE, f), sortie)
    shutil.copy(os.path.join(RACINE, 'data', 'vitrine.json'), dossier)
    if len(args) > 1 and os.path.exists(args[1]) and os.path.getsize(args[1]):
        shutil.copy(args[1], os.path.join(dossier, 'bus.json'))
    with open(os.path.join(sortie, 'index.html'), 'w', encoding='utf-8') as f:
        f.write('<!DOCTYPE html><meta charset="utf-8"><title>ROSA TV</title>'
                '<script>location.replace("vitrine.html" + location.search)</script>'
                '<a href="vitrine.html">Ouvrir la vitrine</a>\n')

    maj = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    for nom, source in (('meteo', meteo), ('ligue1', ligue1)):
        chemin = os.path.join(dossier, nom + '.json')
        try:
            contenu = json.dumps({'maj': maj, **source(dossier)}, ensure_ascii=False, separators=(',', ':'))
            etat = 'à jour'
        except Exception as e:  # source en panne : on republie la copie précédente, avec sa date
            print('%s : %s' % (nom, e))
            try:
                contenu = lire(SITE + 'data/%s.json' % nom).decode('utf-8')
                json.loads(contenu)
                etat = 'copie précédente gardée'
                # ses logos aussi, sinon la copie pointerait vers des images absentes
                os.makedirs(os.path.join(dossier, 'logos'), exist_ok=True)
                for n in sorted(set(re.findall(r'@relais/logos/(\d+)\.png', contenu))):
                    with open(os.path.join(dossier, 'logos', n + '.png'), 'wb') as f:
                        f.write(lire(SITE + 'data/logos/%s.png' % n))
            except Exception as e2:
                print('%s : pas de copie précédente (%s)' % (nom, e2))
                continue
        with open(chemin, 'w', encoding='utf-8') as f:
            f.write(contenu)
        print('%s : %s (%d Ko)' % (nom, etat, len(contenu.encode('utf-8')) // 1024))
    return 0


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1:]))
