# CLAUDE.md

BA Lernplattform (HS Mainz, M.Sc. Business Administration): React/Vite-SPA + Express + JSON-Datei
als Datenbank, Oberfläche auf Deutsch, Handy zuerst. Überblick: [README.md](README.md),
Architektur: [docs/architektur.md](docs/architektur.md), Bausteine: [docs/bausteine.md](docs/bausteine.md),
Inhaltspakete: [content/README.md](content/README.md), Server: [docs/betrieb.md](docs/betrieb.md).

## Prüfen

```bash
npm run lint && npm test && npm run build && npm run test:e2e
```

Neue Funktionen bekommen Tests (`tests/` mit echtem Server, `e2e/` mit Browser). Oberflächen am
Handy (390 px) und am Desktop ansehen – nichts darf seitlich überstehen.

## Inhalte (content/)

- Kurz erklären, nur was in der Veranstaltung dran war. Deutsch; englische Begriffe nur bei
  Economical Framework.
- **Alles mit Bildern erklären** – wie die Waage bei den Gleichungen: Jede Regel bekommt ein Bild,
  das die Idee zeigt, bei Funktionen der Graph mit den Punkten aus dem Text. Die Bilder sind SVGs
  aus den `figures*.mjs`-Skripten (Helfer in `content/mathe-tutorium/svg.mjs`), Schrift ≥ 15 px,
  damit sie am Handy lesbar bleiben.
- Gliederung über Überschriften (`heading` in `chapter.json`), Titel ohne Nummern – die App
  nummeriert (Mathe-Tutorium: 1 Mathematische Grundlagen, 2 Funktionen).
- Geänderte Pakete: `version` hochzählen; neue Kapitel mit `after` einreihen.
- Details und Stilregeln: [content/README.md](content/README.md#inhalte-schreiben).

## Nach jedem Auftrag

1. Prüfen (siehe oben), committen, auf den Arbeitszweig pushen.
2. Pull Request nach `main` anlegen – oder den offenen PR des Zweigs aktualisieren.
3. Im Chat das **Server-Update-Skript** angeben: für jede seit dem Server-Stand geänderte Datei
   ein `curl` über die GitHub-Contents-API (Token per `read -rsp`, nie im Chat), Ziel `/root/mba`,
   danach `docker compose restart` (der Container baut beim Start neu).

## Nie

- `.env` oder Passwörter committen; Tokens ausgeben oder speichern.
- Auf einen anderen Zweig als den Arbeitszweig pushen.
