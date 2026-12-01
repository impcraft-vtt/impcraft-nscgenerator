# Impcraft · NSC-Generator (v0.20.0)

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
- **Start:** Neuer NSC · Monster abwandeln · Komplett würfeln · **Laden eröffnen** (nur mit Impcraft · Händler). Ablauf *Schnell* (Volk → Rolle → Übersicht) oder *Ausführlich* (alle Schritte einzeln).
- **Volk:** Völker, Monstervölker (58 Profile mit passenden Merkmalen) oder ein beliebiges Monster als Basis. Ohne Wahl wird nach der Völker-Häufigkeit gewürfelt.
- **Rolle:** Berufe, Kampf-Archetypen, Fraktionen mit Rängen, Priester der Gottheiten, eigene Vorlagen oder frei Hintergrund und Klasse. Vorlagen setzen nie das Volk.
- **Übersicht:** Name und Bilder würfeln, Gottheit/Fraktion, HG, aufklappbare Attribute, Wahlen, Zauber, Ausrüstung, Talente & Merkmale. Erstellen einzeln, „& nächster“ oder als Stapel mit Variation.
- **Verwaltung:** Token- und Portraitordner je Volk, Namenslisten (männlich, weiblich, Familie, Beinamen, Clan), Namensformat, Völker-Häufigkeit, eigene Vorlagen, Standards.

## Fenster und Vollbild
Der Knopf in der Titelleiste schaltet zwischen Fenster und Vollbild um; die Wahl wird je Browser gespeichert. Im schmalen Fenster ist die Navigation eine Symbolleiste (Name beim Darüberfahren, Ziffer für die Reihenfolge, grüne Raute = erledigt), ab 1300 px Breite wird daraus die breite Leiste im Landingpage-Stil mit Live-Vorschau.

## Laden eröffnen (mit Impcraft · Händler)
Ist **Impcraft · Händler** aktiv und bietet die Schnittstelle `createMerchant`, erscheint auf der Startseite die Kachel **Laden eröffnen**:
1. Theme wählen – die Liste kommt aus dem Händler-Modul, eigene Themes eingeschlossen.
2. Volk wählen, dann eine passende Rolle (z. B. Schmied, Alchemist, Wirt, Priester).
3. In der Übersicht ist der Abschnitt **Laden** ausgefüllt: Theme, optional eine Händler-Vorlage, Ladenname (englisch, würfelbar), Dienste.

Bei jeder Händler-Rolle erscheint derselbe Abschnitt auch ohne die Kachel – dann zugeklappt und erst nach Klick auf „als Händler einrichten“ aktiv. Beim Erstellen richtet der Händler den Laden selbst ein; der Generator schreibt keine Händlerdaten. Der Ladenname steht in der Biografie.

## Lizenzen
- Schrift **Spectral**: SIL Open Font License 1.1 (`assets/fonts/Spectral-OFL.txt`), lokal eingebunden.
- Zierelemente (`assets/ui/`): eigene SVG-Grafiken, aus Impcraft · Landingpage übernommen.
- Stimmungsbild (`assets/moods/`): KI-generiert (ChatGPT), frei verwendbar.
- Alle Spielinhalte (Völker, Klassen, Zauber, Monster, Items) kommen aus deinen eigenen Kompendien; das Modul enthält keine Regeltexte.

## Änderungen
- **0.20.0** – Neuer Name **impcraft-nscgenerator** mit einmaliger Übernahme der alten Einstellungen · Look der Impcraft-Landingpage: Nachtblau, flache Goldlinien, eckige Kästen, Schrift Spectral · Navigation mit eigenen Symbolen statt Text, im Fenster als Symbolleiste, im Vollbild als breite Leiste · Umschalter Fenster/Vollbild in der Titelleiste, im Vollbild mit Stimmungsbild · Live-Vorschau im Fenster als Leiste oben · neue Kachel und neuer Schritt **Laden eröffnen** und Abschnitt **Laden** in der Übersicht (benötigt Impcraft · Händler mit `createMerchant`) · Installation und Updates über GitHub.
- **0.19.0** – Letzter Stand als „nsc-generator“: Völker/Monstervölker/Monster, 334 Vorlagen in 24 Kategorien (u. a. Recht & Ordnung, Politik, Faerûn, Fraktionen mit Rängen, 30 Priester), Namensgenerator mit Listen und Format, Bildordner, Talente & Merkmale, Stapel mit Variation.
