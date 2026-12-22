#!/usr/bin/env python3
"""Prépare data/vitrine.json pour la vitrine TV du collège.

- Vigilance Météo-France de l'Essonne, lue dans le flux public MeteoAlarm
  (la page ne peut pas le lire elle-même : le site n'autorise pas les pages web).
- Calendrier des vacances scolaires, zone C (académie de Versailles), en secours
  si data.education.gouv.fr n'est pas joignable depuis le collège.
- Agenda du collège (facultatif) : si le secret AGENDA_ICAL du dépôt contient
  l'adresse iCal d'un calendrier (Google Agenda, ENT…), ses événements des
  60 prochains jours (titre, heure, lieu). Attention : ils deviennent publics.

Lancé par .github/workflows/vitrine-donnees.yml. Seul l'agenda utilise des
bibliothèques externes (icalendar, recurring-ical-events), installées par la tâche.
Le fichier n'est réécrit que si son contenu change, ou une fois par jour
(pour que la page sache que les données sont fraîches). « maj » donne, pour la
vigilance et le calendrier, la date de la dernière lecture réussie : si une source
ne répond plus, cette date vieillit, même si le fichier est réécrit.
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
AGENDA_JOURS = 60
PARIS = 'Europe/Paris'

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


def agenda(maintenant):
    """Événements des AGENDA_JOURS prochains jours du calendrier iCal (secret AGENDA_ICAL)."""
    url = os.environ.get('AGENDA_ICAL', '').strip()
    if not url:
        return None
    if url.startswith('webcal://'):
        url = 'https://' + url[len('webcal://'):]
    from zoneinfo import ZoneInfo
    import icalendar
    import recurring_ical_events
    paris = ZoneInfo(PARIS)
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'vitrine-college-rosa'})
        with urllib.request.urlopen(req, timeout=60) as r:
            cal = icalendar.Calendar.from_ical(r.read())
    except Exception as e:  # le message ne doit jamais contenir l'adresse (secrète)
        raise RuntimeError(str(e).replace(url, '…')) from None
    debut = maintenant.astimezone(paris).date()
    fin = debut + timedelta(days=AGENDA_JOURS)
    sortie = []
    for ev in recurring_ical_events.of(cal).between(debut, fin):
        titre = str(ev.get('SUMMARY', '')).strip()
        if not titre or str(ev.get('STATUS', '')).upper() == 'CANCELLED':
            continue
        lieu = str(ev.get('LOCATION', '')).strip().split('\n')[0][:80]
        d0 = ev.get('DTSTART').dt
        d1 = ev.get('DTEND').dt if ev.get('DTEND') else d0
        if isinstance(d0, datetime):
            if d0.tzinfo is None:
                d0 = d0.replace(tzinfo=paris)
            if isinstance(d1, datetime) and d1.tzinfo is None:
                d1 = d1.replace(tzinfo=paris)
            d0 = d0.astimezone(paris)
            d1 = d1.astimezone(paris) if isinstance(d1, datetime) else d0
            if d0.date() < debut:
                continue
            sortie.append({'date': d0.date().isoformat(), 'heure': d0.strftime('%H:%M'),
                           'fin': d1.strftime('%H:%M') if d1.date() == d0.date() and d1 > d0 else '',
                           'titre': titre[:140], 'lieu': lieu})
        else:
            # journée(s) entière(s) : une ligne par jour, 14 jours au plus
            jours = max(1, min(14, (d1 - d0).days if d1 > d0 else 1))
            for i in range(jours):
                j = d0 + timedelta(days=i)
                if debut <= j < fin:
                    sortie.append({'date': j.isoformat(), 'heure': '', 'fin': '', 'titre': titre[:140], 'lieu': lieu})
    sortie.sort(key=lambda e: (e['date'], e['heure'], e['titre']))
    return sortie[:300]


def sans_dates(doc):
    """Le contenu sans les dates de lecture, pour savoir si quelque chose a vraiment changé."""
    return {k: {c: x for c, x in v.items() if c != 'maj'} if isinstance(v, dict) else v
            for k, v in doc.items() if k != 'genere'}


def main():
    maintenant = datetime.now(timezone.utc)
    horodatage = maintenant.strftime('%Y-%m-%dT%H:%M:%SZ')
    ancien = {}
    if os.path.exists(SORTIE):
        try:
            with open(SORTIE, encoding='utf-8') as f:
                ancien = json.load(f)
        except (OSError, ValueError):
            ancien = {}

    for cle in ('vigilance', 'calendrier'):  # fichiers d'avant l'ajout de « maj »
        if cle in ancien and ancien.get('genere'):
            ancien[cle].setdefault('maj', ancien['genere'])
    nouveau = {
        'vigilance': ancien.get('vigilance', {'departement': DEPARTEMENT['nom'], 'periodes': []}),
        'calendrier': ancien.get('calendrier', {'academie': ACADEMIE, 'periodes': []}),
    }
    erreurs = []
    try:
        nouveau['vigilance'] = {'departement': DEPARTEMENT['nom'], 'source': 'Météo-France via MeteoAlarm', 'maj': horodatage, 'periodes': vigilance(maintenant)}
    except Exception as e:  # on garde les dernières données connues
        erreurs.append('vigilance : %s' % e)
    try:
        periodes = calendrier(maintenant)
        if periodes:
            nouveau['calendrier'] = {'academie': ACADEMIE, 'zone': 'C', 'maj': horodatage, 'periodes': periodes}
    except Exception as e:
        erreurs.append('calendrier : %s' % e)
    try:
        evenements = agenda(maintenant)
        if evenements is not None:
            nouveau['agenda'] = {'source': 'calendrier iCal', 'evenements': evenements}
    except Exception as e:
        erreurs.append('agenda : %s' % e)
        if 'agenda' in ancien:
            nouveau['agenda'] = ancien['agenda']
    nouveau['erreurs'] = erreurs

    meme_contenu = sans_dates(ancien) == sans_dates(nouveau)
    meme_jour = str(ancien.get('genere', ''))[:10] == maintenant.strftime('%Y-%m-%d')
    if meme_contenu and meme_jour:
        print('Rien de nouveau.')
        return 0
    nouveau = {'genere': horodatage, **nouveau}
    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    with open(SORTIE, 'w', encoding='utf-8') as f:
        json.dump(nouveau, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('Écrit : %d période(s) de vigilance, %d période(s) de vacances, %s%s' % (
        len(nouveau['vigilance']['periodes']), len(nouveau['calendrier']['periodes']),
        '%d événement(s) d\'agenda' % len(nouveau['agenda']['evenements']) if 'agenda' in nouveau else 'pas d\'agenda iCal',
        (' — erreurs : ' + ' | '.join(erreurs)) if erreurs else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
