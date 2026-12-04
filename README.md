# Kure 1.5.1 RC3 — Electron Standalone · 家計簿

Revisione cumulativa del progetto Kure 1.5.1 RC2 e delle correzioni dell’assemblatore e dell’icona. Il frontend esistente è JavaScript/CSS statico e il backend usa node:http/https; non sono Nuxt o Fastify. Non sono stati riscritti. Mantiene interfaccia, conti, fatture, F24, backup, utenti, LAN, simulazione, Vault Markdown e integrazioni. Nessun launcher Edge o vecchio EXE è contenuto in questo kit. Il formato dati e la logica finanziaria non sono stati modificati da questa revisione desktop.

## Avvio iniziale: una sola operazione su Windows

1. Estrai tutto lo ZIP in una cartella locale, fuori dall'installazione esistente.
2. Fai doppio clic su **`CREA-KURE-ELECTRON.cmd`**. Richiede connessione a GitHub e PowerShell consentito dalle policy Windows. Non richiede npm o Node installati. Il runtime ufficiale fissato è Electron **45.6.0 Windows x64**; il build controlla il suo SHA-256 ufficiale, scarica e verifica rcedit, incorpora il torii originale, assembla tutti i file e fa un test del Node integrato e due prove della finestra Electron nativa con Vault temporanei separati.
3. Se ha successo, apri `release/Kure-v1.5.1-rc.3-Electron-x64/Kure/App/Kure.exe`. Da quel momento non devi più eseguire lo script. Kure usa il proprio Chromium e Node integrato.
4. Leggi `LEGGIMI.md` nella cartella generata e segui la procedura di copia della vecchia `Data`. Il kit non modifica l'installazione precedente.

Il file scaricato è il **kit di assemblaggio**: non contiene ancora le DLL e il binario Electron. Il download diretto è stato bloccato nell'ambiente di preparazione, quindi non esiste un EXE standalone precompilato qui. Non disabilitare protezioni Windows.

## Se preferisci scaricare Electron manualmente o fare una build offline

Release ufficiale: https://github.com/electron/electron/releases/tag/v45.6.0 . Scarica `electron-v45.6.0-win32-x64.zip` e `SHASUMS256.txt` dalla stessa release ufficiale, e `rcedit-x64.exe` dalla release ufficiale https://github.com/electron/rcedit/releases/tag/v2.0.0 . Poi da PowerShell nella radice di questo kit:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-windows-portable.ps1 -RuntimeZip 'D:\Downloads\electron-v45.6.0-win32-x64.zip' -ChecksumFile 'D:\Downloads\SHASUMS256.txt' -IconEditor 'D:\Downloads\rcedit-x64.exe'
```

Per Windows ARM64 usa `-Architecture arm64` (seleziona anche lo ZIP arm64 corrispondente per la build offline; rcedit x64 richiede emulazione x64). La scelta predefinita x64 è motivata dal precedente pacchetto Windows x64. La cartella finale non viene mai sovrascritta se esiste: scegli una nuova `-OutputDir` per un nuovo assemblaggio.

## Struttura generata

```
release/Kure-v1.5.1-rc.3-Electron-x64/
  Kure/
    App/Kure.exe
    App/resources/app/   # frontend, backend, core
    App/...              # DLL e risorse Chromium
    Data/                # solo un segnaposto, da inizializzare/copiare
  services/              # MCP e Drive: usano il core in resources/app
  scripts/               # configurazione MCP e strumenti
  LEGGIMI.md
  BUILD-INFO.json
  RUNTIME-CHECK.json
  NATIVE-CHECK.json
```

Non è un singolo eseguibile autoestraente: l'intera cartella è portable. Incorpora il torii in Kure.exe prima dei controlli di runtime. Questa modifica invalida la firma digitale originale; il binario finale non è firmato da Kure. Non disabilitare le protezioni di Windows. Finestra e tray mantengono il torii. Il collegamento torii si crea dalla cartella assemblata con `CREA-COLLEGAMENTO.cmd`.

## Sviluppo e CI

- `scripts/test-all.sh` oppure `scripts/test-all.ps1` richiedono Node 22+ per i test sorgente.
- `.github/workflows/windows-folder.yml` assembla la stessa distribuzione su Windows, verifica il runtime e carica il risultato come artifact. Non è stato eseguito qui.
- `clients/android/` è il client offline in sola lettura, invariato; non contiene un APK compilato. Accesso LAN, backup Drive e MCP rimangono disponibili. Non è implementato il sync automatico bidirezionale.
- `TEST-REPORT.md` distingue test eseguiti da quelli ancora necessari.
