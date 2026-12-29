# Armadillo Streams

App desktop Windows basata su Electron: kiosk a schermo intero, blocco pubblicità, promemoria eventi e aggiornamenti tramite GitHub Releases.

## Release e aggiornamenti

La release pubblica corrente è indicata da [GitHub Releases — latest](https://github.com/Wwhiplashh/ArmadilloStreams-v2/releases/latest).

La **1.0.7** include il codice Chromecast ma **C è disattivato per tutti gli utenti**: la riattivazione per tutti è prevista con la **1.0.8**, dopo la verifica sul dispositivo. In questa release C, F6 e F8 sono attivi solo in esecuzione non pacchettizzata con `ARMADILLO_DEV_SHORTCUTS=1`.

### Canali di aggiornamento

- una versione stabile segue solo le release stabili;
- una pre-release installata, per esempio `1.0.7-experimental.18`, resta sul canale `experimental` e non passa automaticamente a una stabile più recente;
- per tornare alla linea stabile bisogna installare manualmente l'installer stabile.

L'updater usa il provider GitHub Releases (`Wwhiplashh/ArmadilloStreams-v2`). Controlla all'avvio e poi ogni ora. Dopo «Riavvia ora» l'app avvia subito l'installer e mostra uno splash in un processo separato finché non compare la nuova finestra; non c'è un'attesa fissa.

Prima installazione: Windows/SmartScreen può mostrare un avviso perché l'installer non è firmato digitalmente (scegliere «Ulteriori informazioni» → «Esegui comunque»). La pubblicazione richiede `GH_TOKEN` con i permessi necessari: `publish.ps1` lo legge dall'ambiente oppure dal file cifrato con DPAPI per l'utente Windows corrente.

## Tasti nel kiosk

| Tasto | Azione |
| --- | --- |
| `Spazio` | Play / Pausa |
| `M` | Muto / riattiva audio |
| `C` | Chromecast: disattivato nella 1.0.7; in sviluppo si abilita con `ARMADILLO_DEV_SHORTCUTS=1` |
| `F6` | Apre lo stream di prova — solo sviluppo con `ARMADILLO_DEV_SHORTCUTS=1` |
| `F8` | Mostra la prossima notifica come test — solo sviluppo con `ARMADILLO_DEV_SHORTCUTS=1` |
| `F9` | Mostra la versione |
| `F10` | Copia i log negli appunti e apre la cartella dei log |
| `Esc` / `Alt+F4` | Chiede conferma prima di uscire |

`C`, `F6` e `F8` sono disattivati per impostazione predefinita e anche nella build pacchettizzata. Si abilitano solo avviando dal sorgente con `ARMADILLO_DEV_SHORTCUTS=1`. Nella 1.0.7 il cast resta disattivato per tutti; la riattivazione per tutti è prevista con la 1.0.8.

## Notifiche e Non disturbare

Windows 11 può attivare automaticamente Non disturbare durante la duplicazione dello schermo, la riproduzione di un gioco, l'uso di un'app a schermo intero e per la prima ora dopo un aggiornamento delle funzionalità. L'app e l'installer non modificano queste impostazioni di sistema. Per ricevere i promemoria, controllare in Impostazioni → Sistema → Notifiche che le regole automatiche indesiderate siano disattivate.

## Comandi

| Comando | Cosa fa |
| --- | --- |
| `npm install` | Installa le dipendenze |
| `npm start` | Avvia in sviluppo (con console log) |
| `npm run check` | Esegue i controlli e i test |
| `.\publish.ps1 -Bump patch` | Bump versione patch + build + pubblicazione GitHub Releases |
| `.\publish.ps1 -Bump minor` | Come sopra ma bump minor |
| `.\publish.ps1 -NoPublish` | Bump + build senza upload |

## File importanti

- `TARGET_URL` e `ALLOWED_HOSTS` in `main.js` (sito principale e domini di redirect).
- `ALLOWED_IFRAME_PATTERNS` in `main.js`: iframe mostrati (`dembed.st`, `premiumtv`, `daddy`).
- Log: `%APPDATA%\armadillo-streams\logs\main.log`.
- Dati app: `%APPDATA%\armadillo-streams\`.
- Installazione: `%LOCALAPPDATA%\Programs\Armadillo Streams\` (per-utente, nessun UAC).

I log locali possono contenere URL con il token di sessione del relay Chromecast: non condividerli pubblicamente.
