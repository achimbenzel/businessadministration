# Inhaltspakete

Kapitel, die mit dem Code ausgeliefert werden. Beim Serverstart wird jedes neue
Paket **einmal** in die Datenbank übernommen (Dateien nach `data/chapters/<id>/`).
Danach gehört das Kapitel der Redaktion wie jedes andere – es lässt sich in der App
bearbeiten, verschieben oder löschen (`contentImported` in `data/db.json` merkt sich,
welche Version importiert wurde).

## Aktualisieren

Ein Paket aktualisieren = Inhalt ändern **und `version` hochzählen**. Beim nächsten Start:

| Zustand des Kapitels in der App | Was passiert |
| --- | --- |
| seit dem Import nicht bearbeitet (Sortieren zählt nicht) | wird durch die neue Version ersetzt; Fach und Position bleiben |
| in der App bearbeitet | bleibt unverändert – die neue Version kommt als **Entwurf** `<id>-v<version>` direkt dahinter |
| gelöscht | bleibt gelöscht |

Ohne höhere `version` wird ein geändertes Paket nicht erneut eingelesen.

```
content/
└── <fach>/
    ├── subject.json       (optional) das Fach selbst, falls es noch nicht existiert
    └── <nr>-<kapitel>/
        ├── chapter.json   Kapitel mit Bausteinen
        ├── img/…          Abbildungen
        └── figures.mjs    (optional) erzeugt die Abbildungen
```

## `chapter.json`

```json
{
  "id": "efed-01-supply-demand-indifferenz",
  "version": 4,
  "subjectId": "economical-framework",
  "lang": "de",
  "position": "first",
  "status": "published",
  "title": "…",
  "summary": "…",
  "blocks": [
    { "type": "text", "tab": "theory", "text": "**fett**, *kursiv* …" },
    { "type": "definition", "tab": "terms", "term": "Konsumentenrente", "termEn": "consumer surplus (CS)", "text": "…", "textEn": "…" },
    { "type": "formula", "tab": "formulas", "title": "…", "text": "CS = ½ · (P_max − P∗) · Q∗", "variables": [{ "symbol": "CS", "meaning": "…" }], "explanation": "…", "example": "…", "analogy": "…" },
    { "type": "image", "tab": "theory", "file": "img/market-equilibrium.svg", "caption": "…", "alt": "…" },
    { "type": "supplyDemand", "tab": "interactive", "a": 100, "b": 2, "c": -20, "d": 4 }
  ]
}
```

- `id` – stabile Kapitel-ID (6–40 Zeichen: `a–z`, `0–9`, `_`, `-`), zugleich die URL `/kapitel/<id>`.
- `version` – ganze Zahl ≥ 1 (Standard 1); hochzählen, um ein importiertes Kapitel zu aktualisieren.
- `subjectId` – das Fach (IDs siehe `server/schema.js`, z. B. `economical-framework`).
- `lang` – Sprache des Inhalts: `"de"` (Standard) oder `"en"`. Die Beschriftungen in den
  Bausteinen folgen ihr („Check answer“ statt „Antwort prüfen“).
- `position` – `"first"` stellt das Kapitel an den Anfang des Fachs; alternativ `after` mit der
  ID eines Kapitels, hinter dem es eingereiht wird. Sonst kommt es ans Ende.
- `status` – `"published"` (Standard) oder `"draft"`.
- `heading` – (optional) `{ "id": "mathe-funktionen", "title": "Funktionen" }` setzt eine
  **Überschrift** direkt über dieses Kapitel. Die Kapitel darunter werden mitnummeriert
  (1.1, 1.2 … unter der ersten Überschrift, 2.1 … unter der zweiten). Sie wird **einmal**
  angelegt (`headingsImported`); in der App umbenannt, verschoben oder gelöscht bleibt sie so.
  Titel ohne Nummer schreiben – die Nummer setzt die App.
- `blocks` – Bausteine wie in [docs/bausteine.md](../docs/bausteine.md). Bilder und Dateien
  verweisen mit `file` auf eine Datei im Paket (`image`: `file`, `files`: `items[].file`,
  Folien: `slides[].file`).
  `tab` legt den Abschnitt fest (`interactive`, `slides`, `terms`, `formulas`, `theory`,
  `practice`); ohne `tab` gilt der Standard nach Typ. Die Einleitung kommt oben in den ersten
  Abschnitt (einen Übersichts-Reiter gibt es nicht; Interaktiv steht vorn, wenn es eine Demo gibt).

Ein Paket mit unbekanntem Fach wird übersprungen (mit Hinweis in der Konsole) und
beim nächsten Start erneut versucht. `CONTENT_DIR=off` schaltet den Import ab.

## `subject.json` – ein Fach mitliefern

```json
{ "id": "mathe-tutorium", "version": 2, "semesterId": "semester-1", "title": "Mathe-Tutorium", "short": "MATHE", "icon": "sigma", "color": "orange", "description": "…" }
```

Liegt im Fach-Ordner neben den Kapiteln. Beim Start wird das Fach **einmal** angelegt –
auch in einer bestehenden Datenbank – und ans Ende seines Semesters gestellt
(`subjectsImported` in `data/db.json`). Danach gehört es der Redaktion: in der App
umbenannt, verschoben oder gelöscht bleibt es so. Fehlt das Semester, wird es beim
nächsten Start erneut versucht. `icon` und `color` wie im Fach-Dialog (`src/lib/subjects.js`).

`version` (Standard 1) hochzählen, um Titel, Kürzel, Icon, Farbe und Beschreibung eines
schon importierten Fachs zu aktualisieren – aber nur, wenn es seit dem Import nicht in
der App bearbeitet wurde. Semester und Position bleiben, ein gelöschtes Fach bleibt gelöscht.

## Abbildungen

Die Grafiken der Economical-Framework-Kapitel erzeugt `economical-framework/figures.mjs`
(es schreibt in die `img/`-Ordner beider Kapitel). Beschriftungen sind deutsch mit dem
englischen Begriff in Klammern; Farben und Flächenbuchstaben entsprechen den Demos.
Die Mathe-Tutorium-Grafiken (nur deutsch) kommen aus `mathe-tutorium/figures.mjs`
(1 Mathematische Grundlagen) und `mathe-tutorium/figures-funktionen.mjs` (2 Funktionen: Graphen,
3D-Flächen); gemeinsame Helfer – Koordinatensystem `plot()`, 3D-Fläche `surface()` – stehen in
`mathe-tutorium/svg.mjs`. Die Accounting-Grafiken (Bilanz als Waage, die vier
Bilanzveränderungen, T-Konten) erzeugt `accounting/figures.mjs` mit denselben Helfern, die
BWL-Grafiken (Flussdiagramm vom EBITDA zum Free Cashflow, Wasserfälle, „Wohin gehen 100 Mio €?“)
`grundlagen-bwl/figures.mjs` – die Zahlen rechnet `src/lib/kpi.js`, wie im Kennzahlen-Rechner:

```bash
node content/economical-framework/figures.mjs
node content/mathe-tutorium/figures.mjs
node content/mathe-tutorium/figures-funktionen.mjs
node content/accounting/figures.mjs
node content/grundlagen-bwl/figures.mjs
```

Damit eine geänderte Abbildung ankommt, `version` in `chapter.json` hochzählen.
Importierte Dateien tragen einen Hash ihres Inhalts im Namen – eine geänderte
Grafik bekommt so eine neue Adresse und der Browser zeigt nicht die alte aus dem Cache.

## Inhalte schreiben

- **Kurz:** pro Idee eine Formelkarte – Formel, eine Zeile Erklärung, ein Beispiel. Nur was in der
  Veranstaltung dran war; keine Folien im Mathe-Tutorium.
- **Mit Bildern erklären:** Jede Regel bekommt ein Bild, das die Idee zeigt – so wie die Waage bei
  den Gleichungen („auf beiden Seiten dasselbe“), der gespiegelte Zahlenstrahl bei „mal minus eins“
  oder der Graph mit markierten Nullstellen. Bei Funktionen immer der Graph mit den Punkten, um die
  es im Text geht. Das Bild steht direkt unter seiner Formelkarte, die Bildunterschrift sagt in
  einem Satz, was man sieht.
- **Sprache:** Deutsch. Englische Fachbegriffe (`termEn`) nur bei Economical Framework (englische Klausur).
- **Formeln** in der Formel-Schreibweise (`x^2`, `\frac{a}{b}`, `\lim_{x \to \infty}`), nicht `²`.
- **Gliederung** über `heading` (siehe oben), Titel ohne Nummern.
