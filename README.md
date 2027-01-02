# News & Update App

Nieuwslezer voor macOS in teletekststijl. Je voegt zelf nieuwssites toe en deelt ze in categorieën in.

## Installeren

1. Download de DMG bij [Releases](https://github.com/NLMGNL/itnewsapp/releases/latest): `arm64` voor een Mac met Apple-chip (M1 en nieuwer), `x64` voor een Intel-Mac.
2. Open de DMG en sleep **News & Update App** naar **Applications**.
3. Open de app. macOS blokkeert hem de eerste keer, omdat de app niet bij Apple is aangemeld (daar is een betaald ontwikkelaarsaccount voor nodig). Ga naar **Systeeminstellingen > Privacy en beveiliging** en klik onderaan op **Open toch**.

Heette de app bij jou nog **IT News App** (versie 1.0)? Verwijder die dan uit Applications. Je bronnen en artikelen blijven bewaard.

## Functies

- **Bron toevoegen**: geef een url en een categorie op. De url mag van een nieuwsfeed (RSS of Atom) zijn, of van een gewone site; dan zoekt de app de feed zelf. Sites zonder feed worden niet ondersteund.
- **Ververs** (⌘R): haalt nieuwe artikelen op van alle bronnen. Dat gebeurt ook bij het starten.
- **Breaking news**: toont de nieuwste artikelen uit de categorieën die je kiest, van de laatste 1 tot 24 uur.
- **Categorieën**: zet ze in je eigen volgorde door de tabbladen te slepen of met de knop **Categorieën**. Daar verwijder je ze ook; je kiest dan of de bronnen naar een andere categorie gaan of ook verdwijnen.
- **Transparantie**: maak het venster doorzichtig met de schuif rechtsboven (0 tot 100%) en kies een stijl: helder glas, matglas, hologram of hologram op matglas. Staat in macOS **Verminder transparantie** aan, dan blijft het matglas dicht.
- **Taal**: Nederlands, Engels, Frans of Duits, te kiezen met het vlaggetje rechtsboven. De artikelen zelf worden niet vertaald.
- **Updates**: controleert of er een nieuwere versie is, downloadt die en opent de DMG.
- **Bladzijden**: lange lijsten en artikelen zijn verdeeld in bladzijden.

Geeft een feed alleen een samenvatting, dan haalt de app de volledige tekst van de site. Dat lukt niet overal, bijvoorbeeld bij betaalde artikelen.

| Toets | Actie |
| --- | --- |
| ← → | vorige of volgende bladzijde |
| ↑ ↓ en Enter | artikel kiezen en openen |
| Esc | terug naar het overzicht |

Bronnen en artikelen staan in `~/Library/Application Support/IT News App/nieuws.db` (de map houdt de oude naam van de app). Een artikel verdwijnt 30 dagen nadat het uit de feed is gehaald.

## Ontwikkelen

```bash
npm install
npm start
npm test
```

GitHub Actions bouwt bij elke push de DMG's. Nieuwe versie uitbrengen: verhoog `version` in `package.json` en zet de wijziging op `main`. De release met de DMG's wordt dan vanzelf gemaakt.

Lettertype: [Kode Mono](https://github.com/isaozler/kode-mono), SIL Open Font License.
