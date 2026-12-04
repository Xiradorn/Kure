# Kure — nota tecnica 1.5.1 RC3

Il motore Markdown e l'interfaccia provengono dalla 1.5.0 RC1. Il runtime desktop è Electron 45.6.0, assemblato con il binario ufficiale, senza Go, Edge o Node esterno per il desktop. Il main avvia direttamente il backend locale. Lo script assembla un'unica cartella portable con MCP e Drive, verifica hash e runtime prima di pubblicare. Vedere `../README.md`, `../LEGGIMI-STANDALONE.md` e `../TEST-REPORT.md`. L'EXE non è stato compilato né testato nativamente in questa sessione.
