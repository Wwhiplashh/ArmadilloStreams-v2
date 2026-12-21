# Armadillo Streams

App desktop (Electron) dedicata allo streaming: kiosk a schermo intero, blocco pubblicità, auto-update via GitHub Releases.

## Comandi

| Comando | Cosa fa |
| --- | --- |
| `npm install` | Installa le dipendenze |
| `npm start` | Avvia in sviluppo (con console log) |
| `.\prepara-icona.ps1` | Genera `build/icon.ico` (app), `build/installerIcon.ico` (setup) e copie in `assets/` |
| `.\publish.ps1 -Bump patch` | Bump versione (patch) + build + publish su GitHub Releases |
| `.\publish.ps1 -Bump minor` | Come sopra ma bump minor |
| `.\publish.ps1 -NoPublish` | Bump + build senza upload |

## Tasti

| Tasto | Azione |
| --- | --- |
| `Spazio` | Play / Pausa |
| `M` | Muto / Riattiva audio |
| `F9` | Mostra versione |
| `F10` | Apri cartella log (evidenzia `main.log`) |
| `Esc` / `Alt+F4` | Chiede conferma uscita |

## Auto-update

- Provider: GitHub Releases (`Wwhiplashh/ArmadilloStreams-v2`), `releaseType: "release"`.
- Check all'avvio + ogni ora.
- Dialog "Aggiornamento pronto" → "Riavvia ora" (splash 5s → chiusura → riapertura).
- `GH_TOKEN` (scope `repo`) serve solo in fase di pubblicazione: variabile d'ambiente o file `%USERPROFILE%\.armadillo-gh-token`.
- Prima installazione: SmartScreen → "Ulteriori informazioni" → "Esegui comunque" (installer non firmato).

## File importanti

- `TARGET_URL` e `ALLOWED_HOSTS` in `main.js` (sito GitHub Pages + domini di redirect).
- `ALLOWED_IFRAME_PATTERNS` in `main.js`: iframe mostrati (`dembed.st`, `premiumtv`, `daddy`).
- Log: `%APPDATA%\armadillo-streams\logs\main.log`.
- Dati app: `%APPDATA%\armadillo-streams\`.
- Installazione: `%LOCALAPPDATA%\Programs\Armadillo Streams\` (per-utente, nessun UAC).
