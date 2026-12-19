#!/usr/bin/env python3
"""Fabrique modele-tableur-vitrine.xlsx : le modèle du tableur partagé de la vitrine TV.

À ouvrir dans Google Drive (« Enregistrer au format Google Sheets »), puis à partager
« Tous les utilisateurs disposant du lien » et à coller dans Réglages › Tableur.
Usage : python3 scripts/modele_tableur.py
"""
import os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'modele-tableur-vitrine.xlsx')
ONGLETS = [
    ('Flash info', ['Message', 'Du', 'Au'], [32 * 2.4, 14, 14], [
        ['Portes ouvertes du collège samedi 16 janvier de 9 h à 12 h', '04/01/2027', '16/01/2027'],
        ["Pensez à rendre l'autorisation de sortie pour le musée", '', ''],
    ]),
    ('Menus', ['Date', 'Entrée', 'Plat', 'Accompagnement', 'Fromage', 'Dessert'], [13, 26, 30, 24, 18, 24], [
        ['04/01/2027', 'Carottes râpées', 'Poulet rôti', 'Haricots verts', 'Yaourt', 'Pomme'],
        ['05/01/2027', 'Potage de légumes', 'Lasagnes', '', 'Emmental', 'Galette des rois'],
    ]),
    ('Anniversaires', ['Prénom', 'Nom', 'Classe', 'Date de naissance'], [16, 16, 10, 18], [
        ['Léa', 'M.', '4eB', '12/03/2013'],
        ['Hugo', 'B.', '6eA', '05/11/2015'],
    ]),
    ('Agenda', ['Date', 'Heure', 'Fin', 'Événement', 'Lieu'], [13, 9, 9, 44, 20], [
        ['07/01/2027', '17:30', '19:00', 'Conseil de classe 3e B', 'Salle 12'],
        ['15/01/2027', '', '', 'Sortie au musée du Louvre (5e)', ''],
    ]),
    ('Affiches', ['Titre', 'Texte', 'Ligne du bas', 'Pictogramme', 'Couleur', 'Image', 'Disposition', 'Du', 'Au'],
     [24, 44, 30, 12, 11, 40, 12, 13, 13], [
        ['Portes ouvertes', 'Venez découvrir le collège, ses classes et ses projets !', 'Samedi 16 janvier · 9 h – 12 h', '🎉', 'rose', '', '', '04/01/2027', '16/01/2027'],
        ['Club échecs', 'Tous les jeudis midi en salle 14. Débutants bienvenus.', '', '♟️', 'bleu', '', '', '', ''],
    ]),
    ('Galerie', ['Image', 'Légende', 'Du', 'Au'], [60, 36, 13, 13], [
        ['(collez ici le lien de partage Google Drive de la photo)', 'Cross du collège', '', ''],
    ]),
]

wb = Workbook()
wb.remove(wb.active)
for nom, entetes, largeurs, exemples in ONGLETS:
    ws = wb.create_sheet(nom)
    ws.append(entetes)
    for ligne in exemples:
        ws.append(ligne)
    for i, w in enumerate(largeurs):
        ws.column_dimensions[chr(65 + i)].width = w
    for c in ws[1]:
        c.font = Font(bold=True, color='FFFFFF')
        c.fill = PatternFill('solid', fgColor='A3164F')
        c.alignment = Alignment(vertical='center')
    ws.freeze_panes = 'A2'
    # dates saisies comme du texte jj/mm/aaaa : lues pareil quelle que soit la langue du tableur
    for col, titre in enumerate(entetes):
        if titre in ('Date', 'Du', 'Au', 'Date de naissance', 'Heure', 'Fin'):
            for r in range(2, 400):
                ws.cell(row=r, column=col + 1).number_format = '@'
wb.save(SORTIE)
print('écrit :', os.path.normpath(SORTIE))
