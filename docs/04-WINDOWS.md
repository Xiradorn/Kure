# Windows x64 / ARM64 — Electron Standalone

Vedi `README.md` del kit e `LEGGIMI-STANDALONE.md` (nella distribuzione: `LEGGIMI.md`). Il workflow Windows usa l'assemblatore `scripts/build-windows-portable.ps1` con Electron 45.6.0 e verifica SHA-256 ufficiale, backend, backup, TLS, MCP e writer lock nel runtime. Il desktop non usa Edge o Node installato. MCP e Drive CLI usano Node separato. Non è necessario installare Kure o modificare le protezioni di Windows. Testare la finestra, tray, demo, upload immagine e salvataggi prima di copiare il Vault personale. Nessun binario Windows è stato assemblato in Linux.

RC2 aggiunge due verifiche reali della finestra Electron nella build Windows (X/tray e X/quit) e il controllo del percorso esatto dei processi residui. La build richiede una sessione Windows con desktop funzionante. Il report `NATIVE-CHECK.json` viene scritto solo dopo esito positivo. La prova GUI interattiva resta necessaria.
