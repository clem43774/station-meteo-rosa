#!/usr/bin/env python3
"""Vérifie une fois par jour que les données de la vitrine TV sont fraîches.

Lancé par .github/workflows/vitrine-surveillance.yml. Si une source n'a pas pu être
lue depuis trop longtemps, la tâche échoue : GitHub prévient alors par e-mail
(réglage par défaut du compte, Settings › Notifications › Actions).

Usage : python3 scripts/surveillance.py data/vitrine.json [data/bus.json]
"""
import json
import sys
from datetime import datetime, timezone

LIMITE_H = 48


def age_heures(texte, maintenant):
    try:
        d = datetime.fromisoformat(str(texte).replace('Z', '+00:00'))
        return (maintenant - d).total_seconds() / 3600
    except (ValueError, TypeError):
        return None


def controler(nom, date, maintenant):
    age = age_heures(date, maintenant)
    if age is None:
        return '%s : aucune date de lecture' % nom
    if age > LIMITE_H:
        return '%s : pas de lecture réussie depuis %d jours (dernière : %s)' % (nom, age // 24, date)
    print('%s : à jour (%d h)' % (nom, age))
    return None


def lire(chemin):
    with open(chemin, encoding='utf-8') as f:
        return json.load(f)


def main(args):
    maintenant = datetime.now(timezone.utc)
    problemes = []
    try:
        d = lire(args[0])
        for cle, nom in (('vigilance', 'Vigilance Météo-France'), ('calendrier', 'Vacances scolaires')):
            problemes.append(controler(nom, (d.get(cle) or {}).get('maj') or d.get('genere'), maintenant))
        problemes += ['Dernière erreur — ' + e for e in d.get('erreurs', []) if any(problemes)]
    except (OSError, ValueError) as e:
        problemes.append('data/vitrine.json illisible : %s' % e)
    if len(args) > 1:
        try:
            problemes.append(controler('Horaires des bus', lire(args[1]).get('genere'), maintenant))
        except (OSError, ValueError) as e:
            problemes.append('data/bus.json illisible ou pas encore publié : %s' % e)
    problemes = [p for p in problemes if p]
    for p in problemes:
        print('::error::' + p)
    return 1 if problemes else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
