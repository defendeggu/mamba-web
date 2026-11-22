# Mamba

Neuauflage von **Mamba** (Bert Uffen, 1993, Windows 3.1) als Web-Applikation – spielbar im
Browser, auf dem Desktop wie auf dem Handy.

Mamba ist kein Snake-Spiel. Du steuerst eine **Spinne**, ziehst Netzfäden durchs offene Feld und
schliesst damit Flächen ein. Eine oder mehrere **Schlangen** patrouillieren im offenen Bereich:
Berühren sie deinen aktiven Faden oder dich selbst, kostet das ein Leben. Ein Level ist geschafft,
sobald **75 %** der beanspruchbaren Fläche erobert sind – und alle **30 Sekunden** musst du ein
Netz schliessen, sonst verlierst du ein Leben.

## Funktionen

- **Drei Darstellungen**, im Startmenü wählbar: *Dunkel*, *Hell* und *Retro* im Look des
  originalen WinMamba unter Windows 3.1. Die Wahl merkt sich der Browser.
- **Bestenliste** auf dem Server (SQLite), Eintrag nach dem Game Over.
- **Level-Editor** zum Malen eigener Level, teilbar per Link.
- **Touch-Bedienung** mit Wischgesten und einem D-Pad auf Geräten ohne Maus.

## Steuerung

| Eingabe | Wirkung |
| --- | --- |
| Pfeiltasten / `WASD` | Bewegen |
| `P` / `Esc` | Pause |
| Wischen auf dem Spielfeld | Bewegen (Touch) |
| D-Pad | Bewegen (Touch) |

Die Spinne läuft nach der letzten Eingabe weiter. Auf festem Grund bist du sicher; sobald du ins
offene Feld trittst, spinnst du einen Faden. Zurück ins eigene Netz zu laufen ist tödlich – eine
versehentliche Richtungsumkehr wird deshalb verworfen statt ausgeführt.

## Installation mit Docker

Voraussetzung ist Docker mit dem Compose-Plugin. Node.js wird dafür nicht gebraucht.

```bash
git clone https://github.com/defendeggu/mamba-web.git
cd mamba-web
docker compose up -d --build
```

Danach läuft das Spiel auf <http://localhost:8080>. Ob der Container bereit ist, zeigt
`docker compose ps` (Status `healthy`) oder <http://localhost:8080/api/health>, das auch die
laufende Version meldet.

Einen anderen Port wählst du in `docker-compose.yml` unter `ports`, z. B. `'3000:8080'`.

### Aktualisieren

```bash
git pull
docker compose up -d --build
```

Die Bestenliste liegt im Docker-Volume `mamba-data` (`/data/mamba.db` im Container) und bleibt
beim Neubau erhalten. **Nicht** `docker compose down -v` verwenden – `-v` löscht das Volume und
damit die Bestenliste.

### Sichern und Wiederherstellen

Compose benennt das Volume nach dem Projektordner, im Standardfall `mamba-web_mamba-data`
(`docker volume ls` zeigt den genauen Namen). Für eine konsistente Kopie der SQLite-Datei den
Container kurz anhalten:

```bash
docker compose stop
docker run --rm -v mamba-web_mamba-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/mamba-backup.tgz -C /data .
docker compose start
```

Wiederherstellen:

```bash
docker compose stop
docker run --rm -v mamba-web_mamba-data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -f /data/* && tar xzf /backup/mamba-backup.tgz -C /data'
docker compose start
```

### Ohne Compose

```bash
docker build -t mamba-web .
docker run -d --name mamba -p 8080:8080 -v mamba-data:/data --restart unless-stopped mamba-web
```

### Konfiguration

| Variable | Standard | Zweck |
| --- | --- | --- |
| `PORT` | `8080` | Port des Servers im Container |
| `HOST` | `0.0.0.0` | Bind-Adresse |
| `DB_FILE` | `/data/mamba.db` | Pfad zur SQLite-Datei |
| `LOG_LEVEL` | `info` | Fastify-Loglevel |

## Windows-Desktop-App

Neben der Web-Version gibt es Mamba als installierbare Windows-App (Electron). Sie startet in
einem eigenen Fenster, braucht weder Browser noch Internet und führt eine **lokale Bestenliste**
in `%APPDATA%\Mamba\mamba.db`. Diese Datei bleibt bei Updates und beim Deinstallieren erhalten.

### Installieren

`Mamba-Setup-<version>.exe` ausführen. Der Installer fragt nach dem Zielordner, braucht keine
Administratorrechte und legt Verknüpfungen im Startmenü und auf dem Desktop an. Weil die Datei
nicht signiert ist, warnt Windows SmartScreen beim ersten Start: *Weitere Informationen* →
*Trotzdem ausführen*.

### Installer bauen

Am einfachsten über GitHub Actions: Der Workflow *Windows-Installer* läuft bei jedem `v*`-Tag
und jedem Pull Request und lässt sich im Actions-Tab auch von Hand starten. Die fertige `.exe` liegt danach als Artefakt
*Mamba-Setup* am Workflow-Lauf.

Lokal auf einem Windows-Rechner mit Node.js:

```bash
npm ci
npm run dist:win     # erzeugt release/Mamba-Setup-<version>.exe
```

Unter Linux braucht der Installer-Schritt zusätzlich `wine`. Ohne wine entsteht immerhin die
lauffähige, unverpackte App in `release/win-unpacked/`.

Zum Ausprobieren ohne Installer startet `npm run desktop` die App direkt.

### Wie die App aufgebaut ist

`electron/main.ts` lädt denselben Fastify-Server wie die Web-Version, öffnet aber keinen
Netzwerk-Port. Das Fenster lädt die Seite über das eigene Protokoll `app://mamba`, und jede
Anfrage geht per `fastify.inject()` direkt an den Server. Daher gibt es keine Firewall-Abfrage,
und der Ursprung bleibt über Neustarts gleich, sodass die Darstellungswahl im `localStorage`
erhalten bleibt. Links nach aussen (z. B. die Lizenz) öffnen sich im Standardbrowser.

Einschränkung: Der Teilen-Link aus dem Level-Editor beginnt in der Desktop-App mit
`app://mamba/` und lässt sich nirgends öffnen. Level teilen funktioniert vorerst nur in der
Web-Version.

## Entwicklung

Voraussetzung ist **Node.js 22.13 oder neuer** – der Server nutzt das eingebaute `node:sqlite`.
Empfohlen ist Node 24 wie im Docker-Image; mit nvm genügt `nvm use` (siehe `.nvmrc`).

```bash
npm install
npm run dev          # Frontend auf http://localhost:5173
npm run dev:server   # API auf http://localhost:8080 (zweites Terminal)
```

Der Vite-Dev-Server leitet `/api` an Port 8080 weiter. Ohne laufendes Backend funktioniert das
Spiel vollständig, nur die Bestenliste bleibt leer. `dev:server` übersetzt den Server einmal beim
Start; nach Änderungen in `server/` neu starten. Lokal liegt die Datenbank unter `data/mamba.db`.

```bash
npm test             # alle Tests (Engine, UI, Server)
npm run lint
npm run typecheck
npm run build        # Typecheck + Frontend nach dist/ + Server nach server-dist/
npm start            # gebaute Version ausführen, wie im Container
```

### Versionen und Releases

Die Version steht in `package.json` und erscheint in der Fusszeile der Webseite sowie unter
`/api/health`. Versioniert wird nach SemVer: Fehlerbehebungen erhöhen die letzte Stelle, neue
Funktionen die mittlere. Ein Release ist ein Commit mit der neuen Version plus ein annotierter Tag:

```bash
npm version 0.4.0 --no-git-tag-version
git commit -am "Release 0.4.0"
git tag -a v0.4.0 -m "Mamba 0.4.0"
git push origin main v0.4.0
```

## API

| Route | Beschreibung |
| --- | --- |
| `GET /api/health` | Healthcheck mit Versionsnummer |
| `GET /api/scores?limit=20` | Bestenliste, absteigend (`limit` 1–100) |
| `POST /api/scores` | `{ name, score, level, theme }` eintragen (`theme`: `dark`, `light` oder `retro`, optional) |

Die Punktzahl wird im Browser berechnet und ist damit grundsätzlich fälschbar. Der Server prüft
Eingaben mit Zod und weist Werte ab, die für das erreichte Level nicht plausibel sind. Eine echte
serverseitige Verifikation hiesse, den Spielverlauf nachzurechnen – für ein Arcade-Spiel dieser
Grösse unverhältnismässig.

## Aufbau

```
src/engine/   Simulation, reines TypeScript ohne Framework-Bezug, headless testbar
src/render/   Canvas-2D-Renderer und Farbpaletten der Darstellungen
src/react/    Bindung an React: rAF-Loop, Eingaben, HUD-Store
src/ui/       Menüs, HUD, Bestenliste, Level-Editor, Darstellungswahl
src/audio/    Web-Audio-Effekte
server/       Fastify + SQLite
```

Die Engine importiert nichts aus React, dem Renderer oder der UI – das erzwingt eine ESLint-Regel.
Dadurch läuft die gesamte Spiellogik headless im Test.

### Was beim Ändern zu beachten ist

Die Reihenfolge in `simulate()` (`src/engine/game.ts`) ist ein Fairness-Vertrag: Das Netz wird
geschlossen und die Fläche erobert, **bevor** sich die Schlangen bewegen. Wer festen Boden erreicht
hat, soll den Abschluss nicht nachträglich verlieren. Der Golden-Replay-Test in `game.test.ts`
schlägt fehl, sobald diese Reihenfolge sich ändert – er ist bewusst so gebaut und sollte nur nach
einer bewussten Entscheidung neu festgeschrieben werden.

### Darstellungen

Eine Darstellung besteht aus zwei Teilen, die zusammenpassen müssen: den CSS-Variablen in
`src/index.css` (`:root[data-theme=…]`) für die Oberfläche und der Palette in
`src/render/palette.ts` für das Spielfeld. Die Palette kann zusätzlich Zeichenstile einschalten –
Retro nutzt Umrisslinien (`edge`), einen dünnen Faden (`trailThread`) und die gestreifte Schlange
(`snakeTube`). Die Wahl speichert `src/ui/theme.ts` im `localStorage` und setzt sie als
`data-theme` auf `<html>`, bevor die Seite zum ersten Mal gezeichnet wird.

### Level-Editor

Im Hauptmenü unter *Editor*. Gemalte Level werden lauflängenkodiert und base64url-verpackt im
URL-Fragment geteilt – es wird nichts auf dem Server gespeichert.

## Lizenz

[MIT](LICENSE) – created by Adrian S. and Anthropic Claude.

Das originale Mamba stammt von Bert Uffen (1993); diese Neuauflage ist ein unabhängiges
Fan-Projekt.
