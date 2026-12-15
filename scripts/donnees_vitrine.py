#!/usr/bin/env python3
"""Prépare data/vitrine.json pour la vitrine TV du collège.

- Vigilance Météo-France de l'Essonne, lue dans le flux public MeteoAlarm
  (la page ne peut pas le lire elle-même : le site n'autorise pas les pages web).
- Calendrier des vacances scolaires, zone C (académie de Versailles), en secours
  si data.education.gouv.fr n'est pas joignable depuis le collège.

Lancé par .github/workflows/vitrine-donnees.yml. Sans dépendance externe.
Le fichier n'est réécrit que si son contenu change, ou une fois par jour
(pour que la page sache que les données sont fraîches).
"""
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'vitrine.json')
METEOALARM = 'https://feeds.meteoalarm.org/api/v1/warnings/feeds-france'
CALENDRIER = 'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records'
DEPARTEMENT = {'nom': 'Essonne', 'nuts3': 'FR104'}
ACADEMIE = 'Versailles'

NIVEAUX = {1: 'vert', 2: 'jaune', 3: 'orange', 4: 'rouge'}
# awareness_type MeteoAlarm → libellé Météo-France
PHENOMENES = {
    1: 'Vent violent', 2: 'Neige-verglas', 3: 'Orages', 4: 'Brouillard', 5: 'Canicule',
    6: 'Grand froid', 7: 'Vagues-submersion', 8: 'Feux de forêt', 9: 'Avalanches',
    10: 'Pluie-inondation', 12: 'Crues', 13: 'Pluie-inondation',
}


def lire_json(url, timeout=30):
    req = urllib.request.Request(url, headers={'User-Agent': 'rosa-tv-vitrine/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8'))


def num(valeur):
    """'3; orange; Moderate' → 3"""
    try:
        return int(str(valeur).split(';')[0].strip())
    except (ValueError, TypeError):
        return None


def date_iso(texte):
    try:
        return datetime.fromisoformat(str(texte).replace('Z', '+00:00'))
    except ValueError:
        return None


def vigilance(maintenant):
    """Renvoie les périodes de vigilance (jaune et plus) pour l'Essonne.

    Le flux contient l'historique des bulletins : pour chaque phénomène, on ne
    garde que le dernier bulletin publié, qui remplace les précédents.
    """
    data = lire_json(METEOALARM)
    par_type = {}  # type → (date d'envoi, [périodes])
    for w in data.get('warnings', []):
        alerte = w.get('alert') or {}
        if alerte.get('msgType') == 'Cancel':
            continue
        envoi = date_iso(alerte.get('sent')) or datetime.min.replace(tzinfo=timezone.utc)
        for info in alerte.get('info', []):
            if not str(info.get('language', '')).startswith('fr'):
                continue
            zones = info.get('area') or []
            concerne = any(
                DEPARTEMENT['nom'].lower() in str(z.get('areaDesc', '')).lower()
                or any(g.get('value') == DEPARTEMENT['nuts3'] for g in z.get('geocode') or [])
                for z in zones
            )
            if not concerne:
                continue
            params = {p.get('valueName'): p.get('value') for p in info.get('parameter') or []}
            niveau = num(params.get('awareness_level'))
            type_ = num(params.get('awareness_type'))
            if niveau is None or type_ is None:
                continue
            periode = {
                'type': type_,
                'phenomene': PHENOMENES.get(type_, info.get('event', 'Phénomène dangereux')),
                'niveau': NIVEAUX.get(niveau, 'vert'),
                'debut': info.get('onset') or info.get('effective'),
                'fin': info.get('expires'),
            }
            avant = par_type.get(type_)
            if avant is None or envoi > avant[0]:
                par_type[type_] = (envoi, [periode])
            elif envoi == avant[0]:
                avant[1].append(periode)
    resultat = []
    for _, periodes in par_type.values():
        for p in periodes:
            fin = date_iso(p['fin'])
            if p['niveau'] in ('jaune', 'orange', 'rouge') and (fin is None or fin > maintenant):
                resultat.append(p)
    ordre = {'rouge': 0, 'orange': 1, 'jaune': 2}
    resultat.sort(key=lambda p: (ordre[p['niveau']], p['debut'] or ''))
    return resultat


def calendrier(maintenant):
    """Périodes de vacances à venir (date du 1er jour sans cours → date de reprise)."""
    debut = (maintenant - timedelta(days=200)).strftime('%Y-%m-%d')
    params = {
        'where': 'location="%s" and end_date>="%s"' % (ACADEMIE, debut),
        'order_by': 'start_date',
        'limit': '100',
    }
    data = lire_json(CALENDRIER + '?' + urllib.parse.urlencode(params))
    periodes, vus = [], set()
    for r in data.get('results', []):
        if r.get('population') == 'Enseignants':
            continue
        cle = (r.get('description'), r.get('start_date'))
        if cle in vus:
            continue
        vus.add(cle)
        periodes.append({'nom': r.get('description'), 'debut': r.get('start_date'), 'fin': r.get('end_date')})
    return periodes


def main():
    maintenant = datetime.now(timezone.utc)
    ancien = {}
    if os.path.exists(SORTIE):
        try:
            with open(SORTIE, encoding='utf-8') as f:
                ancien = json.load(f)
        except (OSError, ValueError):
            ancien = {}

    nouveau = {
        'vigilance': ancien.get('vigilance', {'departement': DEPARTEMENT['nom'], 'periodes': []}),
        'calendrier': ancien.get('calendrier', {'academie': ACADEMIE, 'periodes': []}),
    }
    erreurs = []
    try:
        nouveau['vigilance'] = {'departement': DEPARTEMENT['nom'], 'source': 'Météo-France via MeteoAlarm', 'periodes': vigilance(maintenant)}
    except Exception as e:  # on garde les dernières données connues
        erreurs.append('vigilance : %s' % e)
    try:
        periodes = calendrier(maintenant)
        if periodes:
            nouveau['calendrier'] = {'academie': ACADEMIE, 'zone': 'C', 'periodes': periodes}
    except Exception as e:
        erreurs.append('calendrier : %s' % e)
    nouveau['erreurs'] = erreurs

    meme_contenu = {k: v for k, v in ancien.items() if k != 'genere'} == nouveau
    meme_jour = str(ancien.get('genere', ''))[:10] == maintenant.strftime('%Y-%m-%d')
    if meme_contenu and meme_jour:
        print('Rien de nouveau.')
        return 0
    nouveau = {'genere': maintenant.strftime('%Y-%m-%dT%H:%M:%SZ'), **nouveau}
    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    with open(SORTIE, 'w', encoding='utf-8') as f:
        json.dump(nouveau, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('Écrit : %d période(s) de vigilance, %d période(s) de vacances%s' % (
        len(nouveau['vigilance']['periodes']), len(nouveau['calendrier']['periodes']),
        (' — erreurs : ' + ' | '.join(erreurs)) if erreurs else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
