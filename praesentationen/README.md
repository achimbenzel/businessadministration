# Präsentationen mit Live-Umfrage

Präsentationen für das Dashboard (Menü **Verwaltung → Präsentationen**, nur Admin): Folien
durchklicken, mit Referentenansicht präsentieren und das Publikum per QR-Code abstimmen lassen –
ohne Anmeldung, auf `https://<Domain>/vote/<Umfrage>`.

```
praesentationen/
├── build.py                         PowerPoint → Folienbilder + Sprechernotizen
└── mitarbeiterbindung/
    ├── presentation.json            Titel, Version, Umfragen (von Hand)
    ├── Praesentation_…pptx          die PowerPoint (Quelle)
    ├── folien.json                  erzeugt: Dateien und Notizen je Folie
    └── folien/                      erzeugt: folie-01.png … (1920 × 1080), klein/ (Vorschau)
```

## PowerPoint ändern

1. Die PowerPoint im Dashboard herunterladen (**PowerPoint**), ändern, im Ordner ersetzen –
   oder sie Claude geben, der das übernimmt.
2. Bilder und Notizen neu erzeugen (braucht LibreOffice und poppler-utils, nur hier, nicht auf dem Server):

   ```bash
   python3 praesentationen/build.py praesentationen/mitarbeiterbindung
   ```

3. In `presentation.json` die `version` hochzählen (neue Bildadressen, kein alter Browser-Cache).
   Haben sich Folien verschoben, `qr.slide` und `results.slide` der Umfrage anpassen.

**Folien ausblenden:** in PowerPoint „Folie ausblenden“ (oder Claude sagen, welche). `build.py`
lässt sie weg, die übrigen behalten ihre Nummer wie in PowerPoint (auf der Folie, in den Notizen und
in der Referentenansicht: „Folie 15 von 36“). Zurückholen: wieder einblenden und neu bauen.
Aktuell ausgeblendet: Folie 12–14 (Studienlage: Fachkräfte, Bindung lohnt sich, klassische Instrumente)
und Folie 33 (Diskussion: Was bindet Beschäftigte wirklich?).
4. Committen, Server-Update wie immer. Die Stimmen bleiben erhalten.

## Umfragen (`presentation.json`)

```json
{
  "id": "arbeitgeber",                    // Adresse: /vote/arbeitgeber
  "question": "…", "hint": "…",
  "options": ["…", "…"],                  // 2–8 Antworten, A, B, C …
  "qr": { "slide": 3, "box": [7.1, 36, 28.4, 48] },       // Folie mit QR-Code
  "results": { "slide": 4, "box": [4.5, 24, 91, 64] }     // Folie mit Kuchendiagramm
}
```

`box` ist die Fläche auf der Folie in Prozent: `[links, oben, Breite, Höhe]`. Dort legt die App
den QR-Code bzw. das Kuchendiagramm über das Folienbild – in der PowerPoint bleibt die Stelle frei
(Folie 3: die dunkelblaue Karte, Folie 4: die leere Fläche unter der Frage).

Die Adresse auf dem QR-Code ist `PUBLIC_URL` aus der `.env`, sonst die erste Domain aus
`ALLOWED_HOSTS` mit `https://` (auf dem Server also `https://mba.confinium.io`).

## Präsentieren

- **Ein Laptop mit Beamer:** *Präsentieren* → Referentenansicht (aktuelle und nächste Folie,
  Notizen, Timer, Uhrzeit, Stimmen). *Publikum öffnen* öffnet die Folien in einem eigenen Fenster;
  Chrome/Edge fragen einmal nach den Bildschirmen und legen es im Vollbild auf den Beamer.
  Sonst: Fenster hinüberziehen und hineinklicken (oder F11). Beide Fenster bleiben über einen
  BroadcastChannel im Gleichschritt.
- **Zwei Geräte:** Publikumsansicht `/praesentationen/<id>/publikum` auf dem Rechner am Beamer
  (anmelden, der User-Zugang reicht), steuern mit der Referentenansicht auf Laptop oder Handy.
  Die Folien folgen über den Server (Server-Sent Events).
- **Tasten:** → Leertaste Bild↓ weiter, ← Bild↑ zurück, Pos1/Ende, B = schwarz. Ein Presenter
  (Klicker) sendet dieselben Tasten – auch an die Publikumsansicht.
- **Testen:** QR-Code mit dem Handy scannen, abstimmen, danach in der Übersicht oder in der
  Referentenansicht **Ergebnisse löschen**.

Stimmen liegen in `data/polls.json` (getrennt von der Datenbank): eine Stimme pro Browser
(Cookie `ba_vote`), erneutes Abstimmen ändert die Antwort.
