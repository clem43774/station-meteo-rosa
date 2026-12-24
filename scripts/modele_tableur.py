#!/usr/bin/env python3
"""Fabrique modele-tableur-vitrine.xlsx : le modèle du tableur partagé de la vitrine TV.

À ouvrir dans Google Drive (« Enregistrer au format Google Sheets »), puis à partager
« Tous les utilisateurs disposant du lien » et à coller dans Réglages › Tableur.
Usage : python3 scripts/modele_tableur.py
"""
import os
from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'modele-tableur-vitrine.xlsx')
ONGLETS = [
    ('Flash info', ['Message', 'Du', 'Au'], [32 * 2.4, 14, 14], [
        ['Portes ouvertes du collège samedi 16 janvier de 9 h à 12 h', '04/01/2027', '16/01/2027'],
        ["Pensez à rendre l'autorisation de sortie pour le musée", '', ''],
    ]),
    ('Menus', ['Date', 'Entrée', 'Plat', 'Accompagnement', 'Fromage', 'Dessert', 'Pictos', 'Allergènes'], [13, 26, 30, 24, 18, 24, 22, 26], [
        ['04/01/2027', 'Carottes râpées bio', 'Poulet rôti', 'Haricots verts', 'Yaourt', 'Pomme', 'local', 'Lait'],
        ['05/01/2027', 'Potage de légumes', 'Lasagnes végétariennes', '', 'Emmental', 'Galette des rois maison', 'végétarien, fait maison', 'Gluten, lait, œuf, fruits à coque'],
    ]),
    ('Anniversaires', ['Prénom', 'Nom', 'Classe', 'Date de naissance'], [16, 16, 10, 18], [
        ['Léa', 'M.', '4eme2', '12/03/2013'],
        ['Hugo', 'B.', '6eme1', '05/11/2015'],
    ]),
    ('Agenda', ['Date', 'Heure', 'Fin', 'Événement', 'Lieu'], [13, 9, 9, 44, 20], [
        ['07/01/2027', '17:30', '19:00', 'Conseil de classe 3eme2', 'Salle 12'],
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
    ('Vie scolaire', ['Date', 'Heure', 'Classe', 'Information', 'Salle'], [13, 12, 10, 50, 12], [
        ['04/01/2027', '8h-10h', '5eme2', 'Pas de cours de mathématiques', ''],
        ['04/01/2027', '14h', '4eme1', "Cours d'anglais déplacé", 'B12'],
    ]),
    ('Scores', ['Concours', 'Équipe', 'Points', 'Détail'], [22, 18, 10, 30], [
        ['Défi lecture', '5eme2', 1250, ''],
        ['Défi lecture', '4eme3', 1410, 'meilleure progression'],
        ['Défi lecture', '6eme1', 980, ''],
    ]),
    ('Clubs', ['Jour', 'Club', 'Heure', 'Salle', 'Détail', 'Du', 'Au'], [20, 26, 15, 16, 40, 13, 13], [
        ['Mardi', 'Club échecs', '12h30-13h20', 'Salle 14', 'Débutants bienvenus', '', ''],
        ['Lundi et jeudi', 'Chorale', '12h45', 'Salle de musique', '', '', ''],
    ]),
    ('CDI', ['Rubrique', 'Titre', 'Auteur', 'Avis', 'Proposé par', 'Image', 'Du', 'Au'], [20, 32, 26, 60, 16, 40, 13, 13], [
        ['Livre de la semaine', 'Vingt Mille Lieues sous les mers', 'Jules Verne', 'Une aventure au fond des océans, à bord du sous-marin du capitaine Nemo.', '', '', '04/01/2027', '10/01/2027'],
        ['Coup de cœur', 'Le Petit Prince', 'Antoine de Saint-Exupéry', "Court, drôle et touchant : on peut le relire à tout âge.", 'Léa, 5eme2', '', '', ''],
    ]),
    # vide exprès : la TV garde les horaires inscrits dans la page
    ('Sonneries', ['Jour', 'Cours', 'Début', 'Fin'], [16, 22, 12, 12], []),
    # vide exprès : une ligne remplie = message plein écran sur la TV en moins d'une minute
    ('Urgence', ["Message d'urgence", 'Titre', 'Type', "Jusqu'à"], [60, 24, 16, 14], []),
]
# 4 classes en 6e, 5e et 4e, 5 en 3e : proposées dans la colonne « Classe »
CLASSES = ['%deme%d' % (n, i) for n, nb in ((6, 4), (5, 4), (4, 4), (3, 5)) for i in range(1, nb + 1)]
NOTES = {
    'Anniversaires': "Classe : choisissez-la dans la liste de la case (6eme1, 5eme3…).",
    'Urgence': "Écrire une ligne ici affiche un message d'urgence en plein écran sur la TV "
               "(en moins d'une minute, même en veille). Effacer la ligne pour l'arrêter.\n"
               "Type : exercice, abri (mise à l'abri), évacuation ou info.\n"
               "Jusqu'à : heure de fin facultative (ex. 10:30) ; sans heure de fin, le message s'arrête seul au bout de 12 h.",
    'Clubs': "Jour : mardi, lundi et jeudi, du lundi au vendredi ou tous les jours. "
             "La diapo montre les clubs du jour, puis à partir de 14 h ceux du prochain jour de cours.",
    'CDI': "Rubrique : livre de la semaine, nouveauté ou coup de cœur.\n"
           "Image : lien vers la couverture (facultatif). Pour un élève, le prénom et la classe suffisent.",
    'Sonneries': "Un cours par ligne : M1, 8h30, 9h25. Jour vide = tous les jours ; écrire mercredi pour un horaire à part "
                 "(sinon le mercredi garde les cours du matin).\nLes récrés et la pause de midi se devinent d'après les trous entre deux cours.\n"
                 "Rempli, cet onglet remplace les horaires saisis dans la page.",
    'Vie scolaire': "Absences, cours déplacés, changements de salle. Affiché le jour même "
                    "(et la veille à partir de midi sur la diapo).\nClasse : choisissez-la dans la liste, ou écrivez-en plusieurs (5eme1 et 5eme2). Évitez les noms des professeurs.",
}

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
    if nom in NOTES:
        ws['A1'].comment = Comment(NOTES[nom], 'Vitrine TV', width=320, height=140)
    # dates saisies comme du texte jj/mm/aaaa : lues pareil quelle que soit la langue du tableur
    for col, titre in enumerate(entetes):
        if titre in ('Date', 'Du', 'Au', 'Date de naissance', 'Heure', 'Début', 'Fin', "Jusqu'à"):
            for r in range(2, 400):
                ws.cell(row=r, column=col + 1).number_format = '@'
    if 'Classe' in entetes:
        # simple proposition : on peut aussi écrire plusieurs classes, un niveau ou un groupe
        liste = DataValidation(type='list', formula1='"' + ','.join(CLASSES) + '"', allow_blank=True, showErrorMessage=False)
        lettre = chr(65 + entetes.index('Classe'))
        liste.add('%s2:%s400' % (lettre, lettre))
        ws.add_data_validation(liste)
wb.save(SORTIE)
print('écrit :', os.path.normpath(SORTIE))
