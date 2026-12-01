# BA Lernplattform · Hochschule Mainz

Eine Web-App zum Lernen der Inhalte des Masterstudiengangs
**Business Administration (M.Sc.)** der Hochschule Mainz – gegliedert nach
**Semester → Fach → Kapitel**. Die Inhalte werden direkt in der App gepflegt,
wie in einem CMS: Kapitel bestehen aus **Bausteinen** (ähnlich wie in Notion) –
Text, Definitionen, Hinweise, Formeln, Tabellen, Karteikarten, Quizfragen,
Bilder, Dateien, Links und interaktive Demos.

Dark Mode, mobile first, Icons von [lucide](https://lucide.dev), Schrift
DM Sans lokal gebündelt (kein CDN). Aufbau nach der Projekt-Blaupause des
„Confinium Dashboard“ (React + Vite, Express, JSON-Datenbank, `node:test`,
Playwright).

## Funktionen (MVP)

- **Login** – ohne Passwort kein Zugriff. Zwei Konten:
  - `User` – **Betrachter**: liest alle veröffentlichten Kapitel, übt Karteikarten, löst Quizfragen.
  - `Admin` – **Redaktion**: legt Semester, Fächer und Kapitel an und bearbeitet sie.
  - Die Passwörter stehen in der `.env` (siehe unten).
- **Semester & Fächer** – angelegt ist das 1. Semester mit:
  - Personalmanagement & Organisation
  - Economical Framework for Entrepreneurial Decisions
  - Grundlagen der BWL (Kennzahlen vom EBITDA zum Free Cashflow, mit Rechner)
  - Accounting (Buchführung nach HGB, mit Buchungs-Trainer)
  - Rechtliche Rahmenbedingungen unternehmerischer Entscheidungen
  - Kosten- & Leistungsrechnung
- **Kapitel-Editor (Admin)** – Bausteine hinzufügen (Menü oder „/“ in einem leeren
  Textbaustein), per Ziehen sortieren, duplizieren, umwandeln, löschen mit
  „Rückgängig“. Speichert automatisch beim Tippen. Kapitel sind zuerst
  **Entwurf** und werden mit einem Klick **veröffentlicht**.
- **Lernen** – Karteikarten pro Fach üben (umdrehen, „Gewusst“/„Nochmal“, Wischen),
  Quizfragen mit Auflösung, Kapitel als „gelernt“ markieren, Fortschritt pro
  Fach, „Weiterlernen“ auf der Startseite. Der Fortschritt wird pro Gerät gespeichert.
- **Suche** (Strg/⌘ + K) über Fächer, Kapitel und den Text aller Bausteine.
- **Papierkorb** – gelöschte Kapitel bleiben 30 Tage wiederherstellbar.
- **Achim-Informatik-Ticket** – eigener Punkt in der Navigation (mit Zahl der offenen Tickets):
  Alle Angemeldeten schreiben Tickets (Fehler, Wunsch, Frage, Sonstiges; Name optional). Sie hängen
  als Notizen an einer Pinnwand und auf der Übersicht, bis der Admin sie abhakt; Erledigtes lässt
  sich wieder öffnen oder löschen.
- **Impressum & Datenschutz** – ohne Anmeldung erreichbar (Links unter dem Login) und in
  der App (unten in der Seitenleiste); Texte in `src/legal/`. Ein **Cookie-Hinweis** erklärt
  beim ersten Besuch, dass nur das Login-Cookie und der lokale Lernfortschritt gespeichert werden.
- **App-Icon** für „Zum Home-Bildschirm“ (Android, iOS) – erzeugt mit `npm run icons`.
- **Inhaltspakete** – Kapitel können auch im Repo unter `content/` vorbereitet werden
  und werden beim Serverstart einmal übernommen (siehe [content/README.md](content/README.md)).
  Im Fach Economical Framework: *Angebot & Nachfrage (Supply & Demand)* und *Budgetgerade &
  Indifferenzkurven (Consumer Choice)* – auf Deutsch mit englischen Fachbegriffen und Definitionen
  (die Klausur ist englisch).
- **Mathe-Tutorium** (1. Semester), gegliedert in **1 Mathematische Grundlagen** (Summen- und
  Produktzeichen, Potenzgesetze, binomische Formeln, Logarithmen, Wurzeln, Gleichungen und
  Ungleichungen) und **2 Funktionen** (Grundlagen, mehrere Variablen, Produktions- und
  Kostenfunktionen) – kurze Formelkarten, jede Regel mit Bild oder Graph, Übungen, Karteikarten, Quiz.
- **Accounting** (1. Semester): Grundlagen der Buchführung in Deutschland (HGB, AO, GoB, Belege,
  Aufbewahrungsfristen, Inventur/Inventar/Bilanz, Kontenrahmen) mit allen wichtigen Begriffen,
  Bilanz und Bilanzveränderungen, Konten mit Soll und Haben – und ein **Buchungs-Trainer**:
  Geschäftsfälle buchen, Aktivtausch/Passivtausch/Bilanzverlängerung/-verkürzung erkennen,
  Bilanz und T-Konten rechnen mit.
- **Grundlagen der BWL** (1. Semester): **Vom EBITDA zum Free Cashflow** – Flussdiagramm mit
  Gewinnseite (EBIT → EBT → Jahresüberschuss) und Cashflow-Seite (NOPAT → Brutto-Cashflow → Free
  Cashflow), Wasserfälle und ein **Kennzahlen-Rechner**: an 100 Mio € EBITDA sehen, wo wie viel
  Geld abgeht und was am Ende übrig bleibt.
- **Präsentationen mit Live-Umfrage** (Admin, Menü „Präsentationen“) – PowerPoint als Folien im
  Browser, Referentenansicht (aktuelle/nächste Folie, Notizen, Timer, Uhrzeit, Stimmen),
  Publikumsansicht im Vollbild auf dem Beamer (zweiter Bildschirm oder zweites Gerät). Auf einer
  Folie ein QR-Code: Das Publikum stimmt ohne Anmeldung am Handy ab, die nächste Folie zeigt das
  Ergebnis live als Kuchendiagramm; „Ergebnisse löschen“ für Testläufe. Siehe
  [praesentationen/README.md](praesentationen/README.md).
- **Überschriften im Fach** – gliedern die Kapitelliste (1 Grundlagen → 1.1, 1.2 …); anlegen,
  umbenennen und zusammen mit den Kapiteln per Ziehen sortieren.
- **Folien** als Baustein – blättern, wischen, Pfeiltasten oder im Vollbild präsentieren.
- **Formeln** in einer kleinen LaTeX-Schreibweise (`a^{x+y}`, `\sum_{i=1}^{n}`, `\frac{a}{b}` …),
  auch mitten im Text zwischen `$…$` – ohne Mathe-Bibliothek, offline.
- **Interaktive Demos** als Bausteine – Markt-Demo mit Szenarien (Verschiebungen, Weltmarkt, Zoll,
  Höchst-/Mindestpreis) und Flächen A, B, C … mit Gewinnern und Verlierern; Haushaltsoptimum mit
  Budgetgerade, Indifferenzkurven und GRS-vs.-GRT-Vergleich in einem eigenen Bündel.
- **Inhaltssprache pro Kapitel** (Deutsch/Englisch) – die Beschriftungen in den Bausteinen folgen ihr.
- **Abschnitte** – Kapitel mit Inhalt in mehreren Bereichen werden in Reitern gelesen:
  Interaktiv (zuerst, wenn es eine Demo gibt) · Folien · Begriffe · Formeln · Theorie · Übungen, mit
  Inhaltsverzeichnis (Spalte am Desktop, Blatt am Handy) und „Weiter“ am Ende jedes Reiters.
- **Formeln zum Verstehen** – Formel-Bausteine mit Symbol-Legende, Erklärung in einfachen
  Worten, Rechenbeispiel und Alltagsvergleich; Definitionen optional mit englischem Begriff.
- **Als App installierbar** (PWA-Manifest, Icons, iOS-Meta-Tags).

## Schnellstart

Voraussetzung: **Node.js ≥ 20.12** (empfohlen 22, siehe `.nvmrc`).

```bash
npm install
cp .env.example .env      # dann USER_PASSWORD und ADMIN_PASSWORD eintragen
npm run dev               # http://127.0.0.1:4200
```

`npm run dev` startet den Vite-Dev-Server (4200) und die API (4300) zusammen.
Ohne gesetzte Passwörter startet der Server nicht und sagt, was fehlt.

### Die `.env`

| Variable | Bedeutung |
| --- | --- |
| `USER_PASSWORD` | Passwort für den Betrachter (Benutzername `User`) |
| `ADMIN_PASSWORD` | Passwort für den Admin (Benutzername `Admin`) |
| `SESSION_SECRET` | Schlüssel zum Signieren der Login-Cookies. Leer = Abmeldung bei jedem Neustart |
| `SESSION_DAYS` | Gültigkeit eines Logins in Tagen (Standard 30) |
| `HOST`, `API_PORT` | Adresse/Port des Servers (Standard `127.0.0.1:4300`) |
| `ALLOWED_HOSTS` | eigene Domain(s) für den Betrieb auf einem Server |
| `COOKIE_SECURE` | `auto` (Standard), `true` oder `false` |
| `MAX_UPLOAD_MB` | maximale Dateigröße pro Upload (Standard 50) |

Ein Passwort in der `.env` ändern meldet alle Geräte ab. Die `.env` ist in
`.gitignore` und wird nie committet; Vite gibt nur `VITE_*`-Variablen an den
Browser weiter, die Passwörter bleiben also auf dem Server.

## Produktion

```bash
npm run build
npm start                 # ein Prozess: API + gebautes Frontend auf 127.0.0.1:4300
```

Für den Betrieb auf einem Server (HTTPS per Reverse-Proxy, Domain, Backups)
siehe [docs/betrieb.md](docs/betrieb.md). Für einen VPS mit Nginx Proxy Manager liegt
eine fertige `docker-compose.yml` bei (`docker compose up -d`, Details ebenfalls dort).

## Scripts

| Befehl | Was es tut |
| --- | --- |
| `npm run dev` | Dev-Server + API mit Auto-Reload |
| `npm run build` | Frontend nach `dist/` bauen |
| `npm start` | Produktion: API + `dist/` |
| `npm run lint` | ESLint |
| `npm test` | API- und Unit-Tests (`node:test`) |
| `npm run test:e2e` | Browser-Tests mit Playwright gegen den Build (vorher `npm run build`) |
| `npm run check` | lint + test + build |
| `npm run licenses` | Lizenzen aller installierten Pakete prüfen |
| `npm run icons` | PWA-Icons aus `public/icons/icon.svg` neu erzeugen |

## Projektstruktur

```
├── index.html              Einstieg (viewport-fit=cover, Manifest, Apple-Meta-Tags)
├── vite.config.js          Dev-Server 4200, Proxy /api + /data + /folien → 4300
├── .env.example            Vorlage für die .env (Passwörter)
├── public/                 manifest.webmanifest, icons/
├── data/                   ⚠️ gitignored – Datenbank und hochgeladene Dateien
├── server/
│   ├── index.js            Start: .env laden, Passwörter prüfen, DB laden, listen
│   ├── env.js              .env → process.env
│   ├── app.js              Middleware-Reihenfolge, Routen, /data, SPA
│   ├── auth.js             Login, signierte Session-Cookies, Rollen, Bremse gegen Durchprobieren
│   ├── config.js           Pfade, Ports, Limits
│   ├── db.js               JSON-Datenbank: atomar schreiben, Backups, Selbstheilung
│   ├── schema.js           Schema-Version, leere DB, Erststart-Inhalte (1. Semester)
│   ├── schema/*.js         ein Normalizer pro Sammlung (Semester, Fächer, Kapitel + Bausteine)
│   ├── http.js             Fehler-Handler, Host-/CSRF-/Security-Header-Guards
│   ├── content.js          Inhaltspakete aus content/ beim Start importieren
│   ├── files.js, upload.js Dateinamen, Pfadprüfung, Uploads
│   ├── presentations.js    Präsentationen aus praesentationen/ (Folien, Notizen, Umfragen)
│   ├── polls.js, live.js   Stimmen (data/polls.json), Live-Ereignisse (Server-Sent Events)
│   └── routes/             catalog (Semester/Fächer), chapters, trash, search, tickets, presentations
├── src/
│   ├── main.jsx, App.jsx   React-Root, Login-Schranke, Shell, Routen (lazy)
│   ├── pages/              eine Datei pro Seite
│   ├── components/         wiederverwendbare Komponenten, blocks/ = Bausteine
│   ├── lib/                Logik ohne UI (api, auth, autosave, blocks, inline …)
│   └── styles/             base.css + eine Datei pro Bereich (siehe README dort)
├── content/                Inhaltspakete (Kapitel + Abbildungen), einmal importiert
├── praesentationen/        PowerPoints als Folienbilder + Notizen, Umfragen (build.py)
├── tests/                  API-/Unit-Tests (node:test)
├── e2e/                    Browser-Tests (Playwright, Handy + Desktop)
├── scripts/                Lizenz-Check, Icon-Generator
└── docs/                   Architektur, Bausteine, Betrieb
```

## Dokumentation

- [docs/architektur.md](docs/architektur.md) – Aufbau, Datenmodell, Sicherheit, Abweichungen von der Blaupause
- [docs/bausteine.md](docs/bausteine.md) – alle Bausteine, Formatierung, neuen Baustein-Typ hinzufügen
- [docs/betrieb.md](docs/betrieb.md) – Server-Betrieb, Docker, HTTPS, Backups, Passwörter ändern
- [src/styles/README.md](src/styles/README.md) – CSS-Regeln, Breakpoints, Tokens

## Lizenzen

Alle Abhängigkeiten stehen unter permissiven Lizenzen (MIT, ISC, Apache-2.0,
BSD, OFL für die Schriften) – prüfbar mit `npm run licenses`. Icons
ausschließlich von lucide (ISC). Das Repository selbst hat keine `LICENSE`
(„alle Rechte vorbehalten“); bei einer Veröffentlichung bitte bewusst eine wählen.
