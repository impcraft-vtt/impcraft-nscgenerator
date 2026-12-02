# Impcraft · NSC-Generator (v0.23.0)

NSC-Generator für Foundry VTT V14 mit dnd5e 6.x. Erstellt NSCs als ganz normale NPC-Akteure aus deinen Kompendien – mit den Advancements des Systems, also so, wie auch ein Charakter aufgebaut wird.

## Installation
1. In Foundry unter **Add-on-Module → Modul installieren** diese Manifest-URL eintragen:
   `https://github.com/impcraft-vtt/impcraft-nscgenerator/releases/latest/download/module.json`
2. Das Modul in der Welt aktivieren. Updates kommen danach automatisch über Foundry.
3. Im **Akteure-Verzeichnis** erscheint oben der Knopf **NSC-Generator** (nur für SL).
   Makro: `game.modules.get("impcraft-nscgenerator").api.open()`

### Umstieg vom alten Modul „nsc-generator“
Beim ersten Start übernimmt der neue Generator die Einstellungen des alten Moduls einmalig: eigene Vorlagen, Namenslisten, Bildordner, Namensformat (Welt, beim SL) sowie Völker-Häufigkeit, Ablauf, Quellen-Filter und „Zuletzt benutzt“ (je Browser). Was unter der neuen ID schon eingestellt ist, wird nicht überschrieben. Danach das alte Modul deaktivieren und löschen.

## Ablauf
- **Start:** Neuer NSC · Monster abwandeln · Komplett würfeln · **Laden eröffnen** (nur mit Impcraft · Händler). Ablauf *Schnell* (Volk → Rolle → Übersicht) oder *Ausführlich* (alle Schritte einzeln). Geschlecht *zufällig*, *männlich* oder *weiblich* – bestimmt Name und Bild; bei „zufällig“ wird es je NSC neu gewürfelt, Monstervölker mit festem Geschlecht (z. B. Vetteln) setzen es selbst.
- **Volk:** Völker, Monstervölker (58 Profile mit passenden Merkmalen) oder ein beliebiges Monster als Basis. Ohne Wahl wird nach der Völker-Häufigkeit gewürfelt.
- **Rolle:** rund 260 Berufe und Kampf-Archetypen in 21 Kategorien, eigene Vorlagen oder frei Hintergrund und Klasse. Vorlagen setzen nie das Volk.
- **Übersicht:** Name und Bilder würfeln, Fraktion und Gottheit, HG, aufklappbare Attribute, Wahlen, Zauber, Ausrüstung, Talente & Merkmale. Erstellen einzeln, „& nächster“ oder als Stapel mit Variation.
- **Verwaltung:** Token- und Portraitordner je Volk, Namenslisten (männlich, weiblich, Familie, Beinamen, Clan), Namensformat, Völker-Häufigkeit, Pantheon, eigene Vorlagen, Export/Import, Standards.

## Sprachen
Deutsch und Englisch. Die Sprache folgt der Foundry-Einstellung jedes Benutzers (Einstellungen › Sprache). Vorlagen erscheinen mit deutschem bzw. englischem Namen; Inhalte aus den Kompendien (Völker, Klassen, Zauber, Items) bleiben in der Sprache der Kompendien. Die Biografie-Zeilen (Beruf, Fraktion, Gottheit, Laden) schreibt der Generator in der Sprache des SL, der den NSC erstellt. Fehlt eine Übersetzung, steht der deutsche Text da.

Für Entwicklung: `python3 tools/i18n-check.py` prüft, dass jeder Text in beiden Sprachdateien steht.

## Fraktionen und Pantheon
- **Fraktionen** sind dnd5e-Akteure vom Typ „Fraktion“. In der Übersicht wählst du eine aus; beim Erstellen wird der NSC über die dnd5e-Funktion als Mitglied eingetragen. Damit erscheint er im Fraktionsbogen und im Campaign-Codex-Widget „Faction Renown“. Ränge setzt der Generator noch nicht – dnd5e speichert sie zwar, zeigt sie aber bisher nirgends an.
- **Pantheon:** Götter legst du unter Verwaltung › Pantheon selbst an (`Name | Domäne`, eine pro Zeile). Das Modul enthält keine Götter- oder Settingdaten.

## Sichern und übertragen
Verwaltung › Sichern & Übertragen exportiert Namenslisten, Namensformat, Bildordner, Pantheon, eigene Vorlagen und Völker-Häufigkeit als JSON. Beim Import wählst du **Ergänzen** oder **Ersetzen**. So lassen sich Daten zwischen Welten mitnehmen und eigene Setting-Pakete privat halten.

## Fenster und Vollbild
Der Knopf in der Titelleiste schaltet zwischen Fenster und Vollbild um; die Wahl wird je Browser gespeichert. Im schmalen Fenster ist die Navigation eine Symbolleiste (Name beim Darüberfahren, Ziffer für die Reihenfolge, grüne Raute = erledigt), ab 1300 px Breite wird daraus die breite Leiste im Landingpage-Stil mit Live-Vorschau.

## Laden eröffnen (mit Impcraft · Händler)
Ist **Impcraft · Händler** aktiv und bietet die Schnittstelle `createMerchant`, erscheint auf der Startseite die Kachel **Laden eröffnen**:
1. Theme wählen – die Liste kommt aus dem Händler-Modul, eigene Themes eingeschlossen.
2. Volk wählen, dann eine passende Rolle (z. B. Schmied, Alchemist, Wirt, Priester).
3. In der Übersicht ist der Abschnitt **Laden** ausgefüllt: Theme, optional eine Händler-Vorlage, **Ortsgröße** (Dorf, Stadt, Großstadt – ab Impcraft · Händler 0.12.0), Ladenname (englisch, würfelbar), Dienste. Mit Ortsgröße würfelt der Händler beim Erstellen gleich das passende Sortiment aus; die zuletzt gewählte Ortsgröße bleibt für die nächsten Läden stehen.

Bei jeder Händler-Rolle erscheint derselbe Abschnitt auch ohne die Kachel – dann zugeklappt und erst nach Klick auf „als Händler einrichten“ aktiv. Beim Erstellen richtet der Händler den Laden selbst ein; der Generator schreibt keine Händlerdaten. Der Ladenname steht in der Biografie.

## Lizenzen
- Schrift **Spectral**: SIL Open Font License 1.1 (`assets/fonts/Spectral-OFL.txt`), lokal eingebunden.
- Zierelemente (`assets/ui/`): eigene SVG-Grafiken, aus Impcraft · Landingpage übernommen.
- Stimmungsbild „NSC-Schmiede“ (`assets/moods/schmiede.jpg`) und die Bilder der Startkacheln (`assets/start/`): KI-generiert mit Magnific.
- Alle Spielinhalte (Völker, Klassen, Zauber, Monster, Items) kommen aus deinen eigenen Kompendien; das Modul enthält keine Regeltexte.

## Änderungen
- **0.25.1** – Laden-Kacheln einheitlich: höchstens fünf je Zeile, alle gleich hoch, Bild im festen Seitenverhältnis, Rollen auf zwei Zeilen begrenzt.
- **0.25.0** – Startkacheln mit gemalten Bildern (Magnific) · Laden-Kacheln zeigen das Banner des Themes (benötigt Impcraft · Händler 0.13.1, sonst wie bisher die Grundfarbe) · Rollen den neuen Händler-Themes zugeordnet: Schneider, Tuchhändler, Weber, Färber, Kürschner und Schuster → Schneiderei, Kräuterkundige → Kräuterhändler, Rüstungsschmied → Waffen und Rüstungen; dazu englische Ladennamen für die drei Themes · keine Nummern mehr an der Navigationsleiste.
- **0.24.0** – Laden: neue Auswahl **Ortsgröße** (Dorf, Stadt, Großstadt). Der Händler bekommt beim Erstellen sofort ein Sortiment passend zu Theme und Ortsgröße (benötigt Impcraft · Händler 0.12.0; ältere Versionen blenden die Auswahl aus). „keine“ lässt das Lager wie bisher leer.
- **0.23.0** – Geschlecht direkt auf der Startseite wählbar (zufällig / männlich / weiblich, gleiche Einstellung wie unter Standards) · Hinweis, wenn ein Monstervolk ein festes Geschlecht hat · neues Vollbild-Stimmungsbild „NSC-Schmiede“ statt des Stadtbilds.
- **0.22.0** – Mehrsprachig Deutsch/Englisch (Sprachdateien `lang/de.json`, `lang/en.json`): gesamte Oberfläche, Meldungen, Dialoge, Einstellungen, Kategorien, Völkerprofile, Vorlagennamen, Biografie-Zeilen und Hinweise beim Aufbau · Prüfskript für die Sprachdateien.
- **0.21.0** – Erste öffentliche Version unter dem Namen **impcraft-nscgenerator**: Look der Impcraft-Landingpage (Nachtblau, flache Goldlinien, eckige Kästen, Spectral) · Navigation mit eigenen Symbolen, im Fenster als Symbolleiste, ab 1300 px als breite Leiste · Umschalter Fenster/Vollbild · Laden eröffnen mit Impcraft · Händler (sobald dessen Schnittstelle `createMerchant` verfügbar ist) · Fraktionen über dnd5e-Fraktionsakteure mit Mitgliedschaft · eigenes Pantheon statt eingebauter Götter · keine Setting-Inhalte mehr im Modul · Export/Import aller Verwaltungsdaten · einmalige Übernahme der Einstellungen aus dem alten „nsc-generator“.
