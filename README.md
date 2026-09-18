# Mamba

Neuauflage von **Mamba** (Bert Uffen, 1993, Windows 3.1) als Web-Applikation.

Mamba ist kein Snake-Spiel. Du steuerst eine **Spinne**, ziehst Netzfäden durchs offene Feld und
schliesst damit Flächen ein. Eine oder mehrere **Schlangen** patrouillieren im offenen Bereich:
Berühren sie deinen aktiven Faden oder dich selbst, kostet das ein Leben. Ein Level ist geschafft,
sobald **75 %** der beanspruchbaren Fläche erobert sind — und alle **30 Sekunden** musst du ein
Netz schliessen, sonst verlierst du ein Leben.

## Steuerung

| Eingabe | Wirkung |
| --- | --- |
| Pfeiltasten / `WASD` | Bewegen |
| `P` / `Esc` | Pause |
| Wischen auf dem Spielfeld | Bewegen (Touch) |
| D-Pad | Bewegen (Touch) |

Die Spinne läuft nach der letzten Eingabe weiter. Auf festem Grund bist du sicher; sobald du ins
offene Feld trittst, spinnst du einen Faden. Zurück ins eigene Netz zu laufen ist tödlich — eine
versehentliche Richtungsumkehr wird deshalb verworfen statt ausgeführt.

## Entwicklung

```bash
npm install
npm run dev          # Frontend auf http://localhost:5173
npm run dev:server   # API auf http://localhost:8080 (vorher: npm run build:server)
```

Der Dev-Server leitet `/api` an Port 8080 weiter. Ohne laufendes Backend funktioniert das Spiel
vollständig, nur die Bestenliste bleibt leer.

```bash
npm test         # alle Tests
npm run lint
npm run typecheck
npm run build    # typecheck + Frontend nach dist/ + Server nach server-dist/
```

## Betrieb mit Docker

```bash
docker compose up -d --build
```

Danach läuft das Spiel auf <http://localhost:8080>. Die Bestenliste liegt als SQLite-Datei im
Volume `mamba-data` unter `/data/mamba.db` und übersteht Neustarts.

Ohne Compose:

```bash
docker build -t mamba-web .
docker run -d -p 8080:8080 -v mamba-data:/data mamba-web
```

### Konfiguration

| Variable | Standard | Zweck |
| --- | --- | --- |
| `PORT` | `8080` | Port des Servers |
| `HOST` | `0.0.0.0` | Bind-Adresse |
| `DB_FILE` | `/data/mamba.db` | Pfad zur SQLite-Datei |
| `LOG_LEVEL` | `info` | Fastify-Loglevel |

## API

| Route | Beschreibung |
| --- | --- |
| `GET /api/health` | Healthcheck |
| `GET /api/scores?limit=20` | Bestenliste, absteigend |
| `POST /api/scores` | `{ name, score, level }` eintragen |

Die Punktzahl wird im Browser berechnet und ist damit grundsätzlich fälschbar. Der Server prüft
Eingaben mit Zod und weist Werte ab, die für das erreichte Level nicht plausibel sind. Eine echte
serverseitige Verifikation hiesse, den Spielverlauf nachzurechnen — für ein Arcade-Spiel dieser
Grösse unverhältnismässig.

## Aufbau

```
src/engine/   Simulation, reines TypeScript ohne Framework-Bezug, headless testbar
src/render/   Canvas-2D-Renderer
src/react/    Bindung an React: rAF-Loop, Eingaben, HUD-Store
src/ui/       Menüs, HUD, Bestenliste, Level-Editor
src/audio/    Web-Audio-Effekte
server/       Fastify + SQLite
```

Die Engine importiert nichts aus React, dem Renderer oder der UI — das erzwingt eine ESLint-Regel.
Dadurch läuft die gesamte Spiellogik headless im Test.

### Was beim Ändern zu beachten ist

Die Reihenfolge in `simulate()` (`src/engine/game.ts`) ist ein Fairness-Vertrag: Das Netz wird
geschlossen und die Fläche erobert, **bevor** sich die Schlangen bewegen. Wer festen Boden erreicht
hat, soll den Abschluss nicht nachträglich verlieren. Der Golden-Replay-Test in `game.test.ts`
schlägt fehl, sobald diese Reihenfolge sich ändert — er ist bewusst so gebaut und sollte nur nach
einer bewussten Entscheidung neu festgeschrieben werden.

### Level-Editor

Im Hauptmenü unter *Editor*. Gemalte Level werden lauflängenkodiert und base64url-verpackt im
URL-Fragment geteilt — es wird nichts auf dem Server gespeichert.
