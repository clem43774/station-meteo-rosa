/**
 * Crée le formulaire « Message pour la TV » et le relie à ce tableur.
 * Dans le tableur : Extensions › Apps Script, collez ce texte, puis « Exécuter »
 * (fonction « creerFormulaireTV »). L'adresse du formulaire s'affiche à la fin.
 * Si le formulaire existe déjà, ajoute seulement la validation des envois.
 */
function creerFormulaireTV() {
  var tableur = SpreadsheetApp.getActiveSpreadsheet();
  var onglet = tableur.getSheetByName('Formulaire');
  var message = 'Validation ajoutée au formulaire.';

  if (!onglet) {
    var f = FormApp.create('Message pour la TV du collège');
    f.setDescription('Le message s\'affiche sur la TV après l\'accord du responsable. Ne mettez ni information confidentielle, ni nom de famille d\'élève.');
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
    tableur.getSheets().forEach(function (o) { if (o.getFormUrl()) { o.setName('Formulaire'); onglet = o; } });
    message = 'Formulaire créé. Adresse à garder sur les téléphones :\n\n' + f.getPublishedUrl();
  }

  // colonne « Validé » : la TV n'affiche un envoi qu'une fois la case cochée
  if (onglet && colonneTV(onglet, 'Validé') === 0) onglet.getRange(1, onglet.getLastColumn() + 1).setValue('Validé');
  // à chaque envoi : une case à cocher et un e-mail au propriétaire du script
  var pret = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'nouvelEnvoiTV'; });
  if (!pret) ScriptApp.newTrigger('nouvelEnvoiTV').forSpreadsheet(tableur).onFormSubmit().create();

  SpreadsheetApp.getUi().alert(message);
}

// numéro de la colonne qui porte ce titre (0 : absente)
function colonneTV(onglet, titre) {
  return onglet.getRange(1, 1, 1, onglet.getLastColumn()).getValues()[0].indexOf(titre) + 1;
}

// Lancée toute seule par Google à chaque envoi : ne pas l'exécuter à la main.
function nouvelEnvoiTV(e) {
  var onglet = e.range.getSheet(), ligne = e.range.getRow(), col = colonneTV(onglet, 'Validé');
  if (onglet.getName() !== 'Formulaire' || !col) return;
  onglet.getRange(ligne, col).insertCheckboxes();

  var lire = function (titre) { var c = colonneTV(onglet, titre); return c ? onglet.getRange(ligne, c).getDisplayValue() : ''; };
  var texte = ['Type', 'Titre', 'Message', 'Jour', 'Jusqu\'au'].map(function (t) { return lire(t) ? t + ' : ' + lire(t) : ''; }).filter(String).join('\n');
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'TV du collège : un envoi attend votre accord',
    texte + '\n\nPour l\'afficher, cochez la case « Validé » de la ligne ' + ligne + ', onglet « Formulaire » :\n' + e.source.getUrl());
}
