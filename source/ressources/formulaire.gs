/**
 * Crée le formulaire « Message pour la TV » et le relie à ce tableur.
 * Dans le tableur : Extensions › Apps Script, collez ce texte, puis « Exécuter ».
 * À ne faire qu'une fois. L'adresse du formulaire s'affiche à la fin.
 */
function creerFormulaireTV() {
  var tableur = SpreadsheetApp.getActiveSpreadsheet();
  var deja = tableur.getSheetByName('Formulaire');
  if (deja) throw new Error('L\'onglet « Formulaire » existe déjà.');

  var f = FormApp.create('Message pour la TV du collège');
  f.setDescription('Le message s\'affiche sur la TV en 2 minutes environ. Ne mettez ni information confidentielle, ni nom de famille d\'élève.');
  f.addMultipleChoiceItem().setTitle('Type')
    .setChoiceValues(['Message dans le bandeau', 'Affiche plein écran', 'Vie scolaire', 'Agenda']).setRequired(true);
  f.addParagraphTextItem().setTitle('Message').setRequired(true);
  f.addTextItem().setTitle('Titre').setHelpText('Facultatif');
  f.addDateItem().setTitle('Jour').setHelpText('Facultatif : à partir de quel jour, ou jour de l\'événement (agenda)');
  f.addDateItem().setTitle('Jusqu\'au').setHelpText('Facultatif : sans date, le message disparaît à la fin de la journée de cours');
  f.addTextItem().setTitle('Code').setHelpText('Le code donné par le responsable de la TV');

  f.setDestination(FormApp.DestinationType.SPREADSHEET, tableur.getId());
  SpreadsheetApp.flush();
  // l'onglet des réponses prend le nom que la TV sait lire
  tableur.getSheets().forEach(function (o) { if (o.getFormUrl()) o.setName('Formulaire'); });

  SpreadsheetApp.getUi().alert('Formulaire créé. Adresse à garder sur les téléphones :\n\n' + f.getPublishedUrl());
}
