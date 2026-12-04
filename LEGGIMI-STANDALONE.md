# Kure 1.5.1 RC3 — Electron Standalone · 家計簿

Questa edizione usa Chromium e Node.js incorporati nel runtime ufficiale Electron 45.6.0. Il backend Kure è caricato direttamente dal processo principale Electron, non avviato con Edge, WebView2, un launcher Go o un processo Node esterno. Chromium può creare processi renderer/GPU/utility normali, tutti di Kure.

## Avvio quotidiano (dopo l'assemblaggio)

Apri `Kure/App/Kure.exe` nella cartella generata. Non servono CMD, Edge o Node installato. Lascia tutte le DLL, la cartella `resources` e i file del runtime accanto all'EXE. Non eseguire il software dentro uno ZIP. L'accesso LAN è disattivato all'avvio.

- La X segue la preferenza di Kure (chiusura o tray).
- Dal tray, **Esci completamente** arresta il backend e tutte le finestre, anche la simulazione.
- `CREA-COLLEGAMENTO.cmd` è opzionale: crea un collegamento con l'icona torii nella cartella di distribuzione. L’icona torii è incorporata in Kure.exe prima dei test nativi. La modifica delle risorse invalida la firma originale del binario: Kure.exe non è firmato da Kure. Smart App Control e altre protezioni devono restare abilitate.

## Trasferimento sicuro del tuo Vault

1. Chiudi completamente la versione precedente (finestra e tray).
2. Fai una copia integrale della tua vecchia cartella `Data` in una posizione sicura, mentre Kure è chiuso.
3. Avvia il nuovo Electron con il suo `Kure/Data` vuoto e prova la simulazione, chiusura X/tray e riapertura. Il test automatico del runtime non equivale al collaudo grafico.
4. Chiudi il nuovo Kure. Rinomina la nuova `Kure/Data` di prova (es. `Data-prova`), e copia, non spostare, l'intera vecchia `Data` accanto a `App`. Non unire cartelle parzialmente e non sostituire i file Vault in esecuzione.
5. Avvia, verifica percorso Vault, conti/saldi/fatture e backup. Conserva la versione precedente finché il collaudo è concluso. Non aprire due istanze sulla stessa Data. I lock obsoleti devono essere recuperati soltanto a Kure chiuso; non cancellarli a caso.

## MCP e Google Drive

Il desktop non necessita Node installato; per il MCP STDIO e i tool Drive da riga di comando rimane il prerequisito Node.js 22+ separato (già usato per Codex). I servizi sono inclusi nella distribuzione assemblata, in `services/`, e leggono la stessa logica contabile dentro `resources/app`.

Configurazione MCP da PowerShell nella cartella generata:

```powershell
.\scripts\setup-codex-mcp.ps1 -VaultPath (Resolve-Path '.\Kure\Data\Vault').Path
```

Se avevi configurato MCP puntando alla versione precedente, aggiorna i percorsi server e Vault nel config Codex per usare la nuova copia dopo il collaudo. Non creare più configurazioni con lo stesso nome. `scripts/prova-mcp-Windows.cmd` verifica il Vault tramite Node, senza scrittura. Il MCP è locale e read-only: i dati letti possono essere trasmessi al modello quando li chiedi.

Drive conserva snapshot cifrati `.kurebak` e fusione assistita. Non è sync bidirezionale automatica. Android via LAN usa la stessa UI e API, con certificato HTTPS da verificare; il client offline in sola lettura resta nel progetto sorgente, non in questa distribuzione Windows.

## Stato delle verifiche

Il build script genera `BUILD-INFO.json` con hash del runtime, hash dell’EXE finale, hash dell’icona e stato delle firme e `RUNTIME-CHECK.json` soltanto dopo aver eseguito il backend, backup cifrato, TLS, validazione MCP e rilascio del writer lock tramite Node incorporato in Electron, in una cartella temporanea. Non usa i tuoi dati. Se fallisce, non pubblica la nuova cartella. Il test effettivo del runtime avviene sulla macchina Windows che esegue il build. La RC3 con icona incorporata non è stata eseguita nell’ambiente Linux in cui è preparato il progetto. La finestra, i salvataggi, la tray e Smart App Control richiedono comunque una prova sul tuo PC. Non è stato prodotto né collaudato un APK Android.

## Verifica nativa RC2

Prima di pubblicare la cartella, il build apre due vere finestre Electron su dati temporanei: verifica il rendering della configurazione iniziale, la modalità X/tray, l’apertura della simulazione, il ripristino della finestra, il comando di uscita condiviso con il menu tray e la modalità X/uscita. Controlla che il lock venga rilasciato e che non rimangano processi con il percorso esatto dell’eseguibile assemblato. Registra le prove in `NATIVE-CHECK.json`. Il click fisico sulla tray, l’uso completo della GUI, Smart App Control e i dati reali restano da collaudare manualmente. Il controllo nativo richiede una sessione Windows con desktop funzionante; non è stato eseguito in Linux.
