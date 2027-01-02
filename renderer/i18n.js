'use strict';
// Alle teksten van de app. {n} en {x} worden ingevuld; 'een|meer' is enkelvoud|meervoud.
// Wordt gebruikt door het venster (als script) en door main.js (voor het menu).
const LANGUAGES = {
  nl: { name: 'Nederlands', locale: 'nl-NL' },
  en: { name: 'English', locale: 'en-GB' },
  fr: { name: 'Français', locale: 'fr-FR' },
  de: { name: 'Deutsch', locale: 'de-DE' },
};

const TEXTS = {
  nl: {
    glass: 'Transparantie', glassA: 'A. Helder glas', glassB: 'B. Matglas', glassC: 'C. Hologram', glassD: 'D. Hologram op matglas',
    refresh: 'Ververs', updates: 'Updates', updateTo: 'Update {x}', language: 'Taal', tabs: 'Categorieën',
    search: 'Zoek op titel of bron', chooseCats: 'Kies categorieën', manageCats: 'Categorieën', addSource: 'Bron toevoegen',
    prevPage: '◀ vorige blz', nextPage: 'volgende blz ▶', prevShort: 'vorige blz', breakingLow: 'breaking', sourcesLow: 'bronnen', back: '◀ overzicht', openSite: 'open op site',
    source: 'Bron', status: 'Status', category: 'Categorie', articles: 'Artikelen', updated: 'Bijgewerkt',
    noSourcesHint: 'Er zijn nog geen bronnen. Klik op ‘Bron toevoegen’ om te beginnen.',
    urlLabel: 'Url van de site of de nieuwsfeed', catPlaceholder: 'Bijvoorbeeld: Binnenland', cancel: 'Annuleer', save: 'Opslaan', close: 'Sluit',
    breaking: 'Breaking news', breakingAsk: 'Uit welke categorieën wil je breaking news zien?', breakingHours: 'Toon artikelen van de laatste', hours: '{n} uur|{n} uur',
    all: 'Al het nieuws', sources: 'Bronnen', bannerAll: 'Nieuws', bannerBreaking: 'Breaking',
    fetching: 'Nieuws ophalen…', notReached: '{n} bron niet bereikt|{n} bronnen niet bereikt', updatedAt: 'Bijgewerkt {x}',
    noResults: 'Geen artikelen gevonden.', emptyStart: 'Er zijn nog geen bronnen. Voeg de url van een nieuwssite toe om te beginnen.', emptyBreaking: 'Geen breaking news in de gekozen periode ({x}).',
    emptyChoose: 'Kies eerst uit welke categorieën je breaking news wilt zien.', emptyAll: 'Er zijn nog geen artikelen.',
    page: 'blz {x}', nArticles: '{n} artikel|{n} artikelen', overview: 'nieuwsoverzicht',
    loadingFull: 'Volledig artikel ophalen…', noMore: 'Meer tekst is hier niet beschikbaar. Lees verder op de site.', titleOnly: 'De bron geeft alleen de titel van dit artikel.',
    ok: 'Goed', error: 'Fout', changeCat: 'Categorie wijzigen', remove: 'Verwijder', catOf: 'Categorie van {x}', needUrl: 'Vul een url in.', saving: 'Opslaan…', checking: 'Site controleren…',
    added: 'Bron toegevoegd met {n} artikel.|Bron toegevoegd met {n} artikelen.', removeSource: 'Bron verwijderen?', removeSourceText: '{x} en alle artikelen van deze bron worden verwijderd.',
    addFirst: 'Voeg eerst een bron met een categorie toe.', catsTitle: 'Categorieën beheren', catsHint: 'Zet categorieën met de pijltjes in de volgorde die je wilt, of sleep de tabbladen in het venster.', sortAz: 'Sorteer A-Z', up: '{x} omhoog', down: '{x} omlaag', nSources: '{n} bron|{n} bronnen',
    removeCat: 'Categorie {x} verwijderen?', removeCatWhat: 'Wat moet er met de bronnen in deze categorie gebeuren?', removeCatAll: 'Bronnen en artikelen ook verwijderen', removeCatMove: 'Verplaatsen naar {x}', catRemoved: 'Categorie verwijderd.',
    available: 'Versie {x} is beschikbaar', have: 'Je hebt versie {x}.', updateHow: 'De app downloadt de nieuwe versie, opent de DMG en sluit zichzelf. Sleep de app daarna naar Programma’s en kies ‘Vervang’. Je bronnen en artikelen blijven bewaard.',
    download: 'Download', downloading: 'Downloaden…', dmgOpened: 'DMG geopend', coming: 'Versie {x} komt eraan', comingText: 'De download voor deze Mac staat nog niet klaar. Probeer het later opnieuw.', latest: 'Je hebt de nieuwste versie', version: 'Versie {x}',
    newArticles: '{n} nieuw artikel|{n} nieuwe artikelen', noNew: 'Geen nieuwe artikelen.', allFailed: 'Het nieuws kon niet worden opgehaald.', retry: 'Opnieuw',
    mAbout: 'Over {x}', mHide: 'Verberg {x}', mHideOthers: 'Verberg andere', mShowAll: 'Toon alles', mQuit: 'Stop {x}', mEdit: 'Wijzig', mUndo: 'Herstel', mRedo: 'Opnieuw', mCut: 'Knip', mCopy: 'Kopieer', mPaste: 'Plak', mSelectAll: 'Selecteer alles', mNews: 'Nieuws', mWindow: 'Venster', mMinimize: 'Minimaliseer', mFullscreen: 'Schermvullend', mClose: 'Sluit',
    'e-url': 'Dit is geen geldige url.', 'e-http': 'De site antwoordt met fout {x}.', 'e-size': 'Het antwoord van de site is te groot.', 'e-timeout': 'De site reageert niet op tijd.', 'e-network': 'De site is niet bereikbaar.', 'e-notfeed': 'Dit adres geeft geen nieuwsfeed terug.', 'e-nofeed': 'Op deze site is geen nieuwsfeed (RSS of Atom) gevonden. Probeer het adres van de feed zelf.', 'e-category': 'Vul een categorie in.', 'e-duplicate': 'Deze bron staat al in de lijst.', 'e-gone': 'Dit artikel bestaat niet meer.', 'e-github': 'GitHub antwoordt met fout {x}.', 'e-damaged': 'De download is beschadigd en wordt niet gebruikt.', 'e-open': 'De DMG staat in Downloads, maar openen lukt niet: {x}', 'e-noupdate': 'Er is geen nieuwe versie.',
  },
  en: {
    glass: 'Transparency', glassA: 'A. Clear glass', glassB: 'B. Frosted glass', glassC: 'C. Hologram', glassD: 'D. Hologram on frosted glass',
    refresh: 'Refresh', updates: 'Updates', updateTo: 'Update {x}', language: 'Language', tabs: 'Categories',
    search: 'Search title or source', chooseCats: 'Choose categories', manageCats: 'Categories', addSource: 'Add source',
    prevPage: '◀ previous page', nextPage: 'next page ▶', prevShort: 'previous page', breakingLow: 'breaking', sourcesLow: 'sources', back: '◀ overview', openSite: 'open on site',
    source: 'Source', status: 'Status', category: 'Category', articles: 'Articles', updated: 'Updated',
    noSourcesHint: 'There are no sources yet. Click ‘Add source’ to begin.',
    urlLabel: 'URL of the site or news feed', catPlaceholder: 'For example: Politics', cancel: 'Cancel', save: 'Save', close: 'Close',
    breaking: 'Breaking news', breakingAsk: 'Which categories should breaking news come from?', breakingHours: 'Show articles from the last', hours: '{n} hour|{n} hours',
    all: 'All news', sources: 'Sources', bannerAll: 'News', bannerBreaking: 'Breaking',
    fetching: 'Fetching news…', notReached: '{n} source not reached|{n} sources not reached', updatedAt: 'Updated {x}',
    noResults: 'No articles found.', emptyStart: 'There are no sources yet. Add the URL of a news site to begin.', emptyBreaking: 'No breaking news in the chosen period ({x}).',
    emptyChoose: 'First choose which categories breaking news should come from.', emptyAll: 'There are no articles yet.',
    page: 'page {x}', nArticles: '{n} article|{n} articles', overview: 'news overview',
    loadingFull: 'Fetching full article…', noMore: 'No more text is available here. Read on at the site.', titleOnly: 'The source only provides the title of this article.',
    ok: 'OK', error: 'Error', changeCat: 'Change category', remove: 'Delete', catOf: 'Category of {x}', needUrl: 'Enter a URL.', saving: 'Saving…', checking: 'Checking site…',
    added: 'Source added with {n} article.|Source added with {n} articles.', removeSource: 'Delete source?', removeSourceText: '{x} and all articles from this source will be deleted.',
    addFirst: 'First add a source with a category.', catsTitle: 'Manage categories', catsHint: 'Use the arrows to put categories in the order you want, or drag the tabs in the window.', sortAz: 'Sort A-Z', up: 'Move {x} up', down: 'Move {x} down', nSources: '{n} source|{n} sources',
    removeCat: 'Delete category {x}?', removeCatWhat: 'What should happen to the sources in this category?', removeCatAll: 'Delete the sources and articles too', removeCatMove: 'Move to {x}', catRemoved: 'Category deleted.',
    available: 'Version {x} is available', have: 'You have version {x}.', updateHow: 'The app downloads the new version, opens the DMG and quits. Then drag the app to Applications and choose ‘Replace’. Your sources and articles are kept.',
    download: 'Download', downloading: 'Downloading…', dmgOpened: 'DMG opened', coming: 'Version {x} is on its way', comingText: 'The download for this Mac is not ready yet. Try again later.', latest: 'You have the latest version', version: 'Version {x}',
    newArticles: '{n} new article|{n} new articles', noNew: 'No new articles.', allFailed: 'The news could not be fetched.', retry: 'Try again',
    mAbout: 'About {x}', mHide: 'Hide {x}', mHideOthers: 'Hide Others', mShowAll: 'Show All', mQuit: 'Quit {x}', mEdit: 'Edit', mUndo: 'Undo', mRedo: 'Redo', mCut: 'Cut', mCopy: 'Copy', mPaste: 'Paste', mSelectAll: 'Select All', mNews: 'News', mWindow: 'Window', mMinimize: 'Minimize', mFullscreen: 'Full Screen', mClose: 'Close',
    'e-url': 'This is not a valid URL.', 'e-http': 'The site responds with error {x}.', 'e-size': 'The site’s response is too large.', 'e-timeout': 'The site is not responding in time.', 'e-network': 'The site cannot be reached.', 'e-notfeed': 'This address does not return a news feed.', 'e-nofeed': 'No news feed (RSS or Atom) was found on this site. Try the address of the feed itself.', 'e-category': 'Enter a category.', 'e-duplicate': 'This source is already in the list.', 'e-gone': 'This article no longer exists.', 'e-github': 'GitHub responds with error {x}.', 'e-damaged': 'The download is damaged and will not be used.', 'e-open': 'The DMG is in Downloads, but it cannot be opened: {x}', 'e-noupdate': 'There is no new version.',
  },
  fr: {
    glass: 'Transparence', glassA: 'A. Verre clair', glassB: 'B. Verre dépoli', glassC: 'C. Hologramme', glassD: 'D. Hologramme sur verre dépoli',
    refresh: 'Actualiser', updates: 'Mises à jour', updateTo: 'Version {x}', language: 'Langue', tabs: 'Catégories',
    search: 'Titre ou source', chooseCats: 'Choisir les catégories', manageCats: 'Catégories', addSource: 'Ajouter une source',
    prevPage: '◀ page préc.', nextPage: 'page suiv. ▶', prevShort: 'page préc.', breakingLow: 'dernière minute', sourcesLow: 'sources', back: '◀ sommaire', openSite: 'ouvrir le site',
    source: 'Source', status: 'État', category: 'Catégorie', articles: 'Articles', updated: 'Actualisé',
    noSourcesHint: 'Il n’y a pas encore de source. Cliquez sur « Ajouter une source » pour commencer.',
    urlLabel: 'URL du site ou du flux d’actualités', catPlaceholder: 'Par exemple : Politique', cancel: 'Annuler', save: 'Enregistrer', close: 'Fermer',
    breaking: 'Dernière minute', breakingAsk: 'De quelles catégories voulez-vous voir les infos de dernière minute ?', breakingHours: 'Afficher les articles des dernières', hours: '{n} heure|{n} heures',
    all: 'Toute l’actualité', sources: 'Sources', bannerAll: 'Infos', bannerBreaking: 'Dernière minute',
    fetching: 'Chargement des infos…', notReached: '{n} source injoignable|{n} sources injoignables', updatedAt: 'Actualisé {x}',
    noResults: 'Aucun article trouvé.', emptyStart: 'Il n’y a pas encore de source. Ajoutez l’URL d’un site d’actualités pour commencer.', emptyBreaking: 'Pas d’info de dernière minute sur la période choisie ({x}).',
    emptyChoose: 'Choisissez d’abord les catégories pour les infos de dernière minute.', emptyAll: 'Il n’y a pas encore d’article.',
    page: 'page {x}', nArticles: '{n} article|{n} articles', overview: 'sommaire',
    loadingFull: 'Chargement de l’article complet…', noMore: 'Pas plus de texte disponible ici. Lisez la suite sur le site.', titleOnly: 'La source ne fournit que le titre de cet article.',
    ok: 'OK', error: 'Erreur', changeCat: 'Changer de catégorie', remove: 'Supprimer', catOf: 'Catégorie de {x}', needUrl: 'Saisissez une URL.', saving: 'Enregistrement…', checking: 'Vérification du site…',
    added: 'Source ajoutée avec {n} article.|Source ajoutée avec {n} articles.', removeSource: 'Supprimer la source ?', removeSourceText: '{x} et tous les articles de cette source seront supprimés.',
    addFirst: 'Ajoutez d’abord une source avec une catégorie.', catsTitle: 'Gérer les catégories', catsHint: 'Utilisez les flèches pour mettre les catégories dans l’ordre voulu, ou faites glisser les onglets dans la fenêtre.', sortAz: 'Trier A-Z', up: 'Monter {x}', down: 'Descendre {x}', nSources: '{n} source|{n} sources',
    removeCat: 'Supprimer la catégorie {x} ?', removeCatWhat: 'Que faire des sources de cette catégorie ?', removeCatAll: 'Supprimer aussi les sources et les articles', removeCatMove: 'Déplacer vers {x}', catRemoved: 'Catégorie supprimée.',
    available: 'La version {x} est disponible', have: 'Vous avez la version {x}.', updateHow: 'L’app télécharge la nouvelle version, ouvre le DMG et se ferme. Faites ensuite glisser l’app vers Applications et choisissez « Remplacer ». Vos sources et articles sont conservés.',
    download: 'Télécharger', downloading: 'Téléchargement…', dmgOpened: 'DMG ouvert', coming: 'La version {x} arrive', comingText: 'Le téléchargement pour ce Mac n’est pas encore prêt. Réessayez plus tard.', latest: 'Vous avez la dernière version', version: 'Version {x}',
    newArticles: '{n} nouvel article|{n} nouveaux articles', noNew: 'Aucun nouvel article.', allFailed: 'Impossible de charger les infos.', retry: 'Réessayer',
    mAbout: 'À propos de {x}', mHide: 'Masquer {x}', mHideOthers: 'Masquer les autres', mShowAll: 'Tout afficher', mQuit: 'Quitter {x}', mEdit: 'Édition', mUndo: 'Annuler', mRedo: 'Rétablir', mCut: 'Couper', mCopy: 'Copier', mPaste: 'Coller', mSelectAll: 'Tout sélectionner', mNews: 'Infos', mWindow: 'Fenêtre', mMinimize: 'Placer dans le Dock', mFullscreen: 'Plein écran', mClose: 'Fermer',
    'e-url': 'Cette URL n’est pas valide.', 'e-http': 'Le site répond avec l’erreur {x}.', 'e-size': 'La réponse du site est trop volumineuse.', 'e-timeout': 'Le site ne répond pas à temps.', 'e-network': 'Le site est injoignable.', 'e-notfeed': 'Cette adresse ne renvoie pas de flux d’actualités.', 'e-nofeed': 'Aucun flux d’actualités (RSS ou Atom) trouvé sur ce site. Essayez l’adresse du flux lui-même.', 'e-category': 'Saisissez une catégorie.', 'e-duplicate': 'Cette source est déjà dans la liste.', 'e-gone': 'Cet article n’existe plus.', 'e-github': 'GitHub répond avec l’erreur {x}.', 'e-damaged': 'Le téléchargement est endommagé et ne sera pas utilisé.', 'e-open': 'Le DMG est dans Téléchargements, mais il ne s’ouvre pas : {x}', 'e-noupdate': 'Il n’y a pas de nouvelle version.',
  },
  de: {
    glass: 'Transparenz', glassA: 'A. Klarglas', glassB: 'B. Milchglas', glassC: 'C. Hologramm', glassD: 'D. Hologramm auf Milchglas',
    refresh: 'Aktualisieren', updates: 'Updates', updateTo: 'Update {x}', language: 'Sprache', tabs: 'Kategorien',
    search: 'Titel oder Quelle suchen', chooseCats: 'Kategorien wählen', manageCats: 'Kategorien', addSource: 'Quelle hinzufügen',
    prevPage: '◀ vorige Seite', nextPage: 'nächste Seite ▶', prevShort: 'vorige Seite', breakingLow: 'eilmeldungen', sourcesLow: 'quellen', back: '◀ übersicht', openSite: 'website öffnen',
    source: 'Quelle', status: 'Status', category: 'Kategorie', articles: 'Artikel', updated: 'Aktualisiert',
    noSourcesHint: 'Es gibt noch keine Quellen. Klicke auf „Quelle hinzufügen“, um zu beginnen.',
    urlLabel: 'URL der Website oder des Newsfeeds', catPlaceholder: 'Zum Beispiel: Politik', cancel: 'Abbrechen', save: 'Sichern', close: 'Schließen',
    breaking: 'Eilmeldungen', breakingAsk: 'Aus welchen Kategorien möchtest du Eilmeldungen sehen?', breakingHours: 'Artikel anzeigen der letzten', hours: '{n} Stunde|{n} Stunden',
    all: 'Alle Nachrichten', sources: 'Quellen', bannerAll: 'News', bannerBreaking: 'Eilmeldungen',
    fetching: 'Nachrichten werden geladen…', notReached: '{n} Quelle nicht erreicht|{n} Quellen nicht erreicht', updatedAt: 'Aktualisiert {x}',
    noResults: 'Keine Artikel gefunden.', emptyStart: 'Es gibt noch keine Quellen. Füge die URL einer Nachrichtenseite hinzu, um zu beginnen.', emptyBreaking: 'Keine Eilmeldungen im gewählten Zeitraum ({x}).',
    emptyChoose: 'Wähle zuerst, aus welchen Kategorien du Eilmeldungen sehen möchtest.', emptyAll: 'Es gibt noch keine Artikel.',
    page: 'Seite {x}', nArticles: '{n} Artikel|{n} Artikel', overview: 'nachrichtenübersicht',
    loadingFull: 'Ganzer Artikel wird geladen…', noMore: 'Mehr Text ist hier nicht verfügbar. Lies auf der Website weiter.', titleOnly: 'Die Quelle liefert nur den Titel dieses Artikels.',
    ok: 'OK', error: 'Fehler', changeCat: 'Kategorie ändern', remove: 'Löschen', catOf: 'Kategorie von {x}', needUrl: 'Gib eine URL ein.', saving: 'Wird gesichert…', checking: 'Website wird geprüft…',
    added: 'Quelle mit {n} Artikel hinzugefügt.|Quelle mit {n} Artikeln hinzugefügt.', removeSource: 'Quelle löschen?', removeSourceText: '{x} und alle Artikel dieser Quelle werden gelöscht.',
    addFirst: 'Füge zuerst eine Quelle mit einer Kategorie hinzu.', catsTitle: 'Kategorien verwalten', catsHint: 'Bringe die Kategorien mit den Pfeilen in die gewünschte Reihenfolge oder ziehe die Tabs im Fenster.', sortAz: 'A-Z sortieren', up: '{x} nach oben', down: '{x} nach unten', nSources: '{n} Quelle|{n} Quellen',
    removeCat: 'Kategorie {x} löschen?', removeCatWhat: 'Was soll mit den Quellen in dieser Kategorie passieren?', removeCatAll: 'Quellen und Artikel ebenfalls löschen', removeCatMove: 'Verschieben nach {x}', catRemoved: 'Kategorie gelöscht.',
    available: 'Version {x} ist verfügbar', have: 'Du hast Version {x}.', updateHow: 'Die App lädt die neue Version, öffnet das DMG und beendet sich. Ziehe die App danach in den Ordner „Programme“ und wähle „Ersetzen“. Deine Quellen und Artikel bleiben erhalten.',
    download: 'Laden', downloading: 'Wird geladen…', dmgOpened: 'DMG geöffnet', coming: 'Version {x} ist unterwegs', comingText: 'Der Download für diesen Mac ist noch nicht bereit. Versuche es später erneut.', latest: 'Du hast die neueste Version', version: 'Version {x}',
    newArticles: '{n} neuer Artikel|{n} neue Artikel', noNew: 'Keine neuen Artikel.', allFailed: 'Die Nachrichten konnten nicht geladen werden.', retry: 'Erneut versuchen',
    mAbout: 'Über {x}', mHide: '{x} ausblenden', mHideOthers: 'Andere ausblenden', mShowAll: 'Alle einblenden', mQuit: '{x} beenden', mEdit: 'Bearbeiten', mUndo: 'Widerrufen', mRedo: 'Wiederholen', mCut: 'Ausschneiden', mCopy: 'Kopieren', mPaste: 'Einsetzen', mSelectAll: 'Alles auswählen', mNews: 'Nachrichten', mWindow: 'Fenster', mMinimize: 'Im Dock ablegen', mFullscreen: 'Vollbild', mClose: 'Schließen',
    'e-url': 'Das ist keine gültige URL.', 'e-http': 'Die Website antwortet mit Fehler {x}.', 'e-size': 'Die Antwort der Website ist zu groß.', 'e-timeout': 'Die Website antwortet nicht rechtzeitig.', 'e-network': 'Die Website ist nicht erreichbar.', 'e-notfeed': 'Diese Adresse liefert keinen Newsfeed.', 'e-nofeed': 'Auf dieser Website wurde kein Newsfeed (RSS oder Atom) gefunden. Versuche die Adresse des Feeds selbst.', 'e-category': 'Gib eine Kategorie ein.', 'e-duplicate': 'Diese Quelle ist bereits in der Liste.', 'e-gone': 'Dieser Artikel existiert nicht mehr.', 'e-github': 'GitHub antwortet mit Fehler {x}.', 'e-damaged': 'Der Download ist beschädigt und wird nicht verwendet.', 'e-open': 'Das DMG liegt in „Downloads“, lässt sich aber nicht öffnen: {x}', 'e-noupdate': 'Es gibt keine neue Version.',
  },
};

/** v: een getal (kiest enkel- of meervoud) of een tekst. */
function translate(lang, key, v) {
  let s = TEXTS[lang][key];
  if (typeof v === 'number') {
    const [one, many] = s.split('|');
    s = many && !(v === 1 || (lang === 'fr' && v === 0)) ? many : one;
  }
  return s.replace(/\{[nx]\}/g, () => String(v ?? ''));
}

/** Foutmeldingen komen binnen als 'e-code' of 'e-code:waarde'; andere tekst blijft zoals hij is. */
function translateError(lang, message) {
  const m = /^(e-[a-z]+)(?::([\s\S]*))?$/.exec(message);
  return m && TEXTS[lang][m[1]] ? translate(lang, m[1], m[2]) : message;
}

if (typeof module !== 'undefined') module.exports = { LANGUAGES, TEXTS, translate, translateError };
