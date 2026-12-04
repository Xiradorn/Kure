# Kure — istruzioni operative per Codex (v1.5.1-rc.3 Electron Standalone)

- Applicazione privata Windows con interfaccia dark/light, API locali e dati finanziari Markdown-first.
- `Data/Vault/` contiene le schede permanenti. **Non usare SQLite in fase ordinaria**; `legacy-import.cjs` è riservato alla conversione una tantum.
- Ogni fattura importata deve essere **solo Markdown**: XML/PDF/ZIP sono fonti temporanee. Conservare nei record SHA-256, numero, date, importi, controparte e verifica manuale, **non file binari importati**.
- Gli originali già presenti da versioni legacy si eliminano solo attraverso un comando esplicito e confermato dell'owner; non eliminarli automaticamente dopo aggiornamento.
- Per la Hero, scrivere nel Vault `kure_hero_x/y/zoom/dim`, senza ritagliare o modificare i file immagine originali.
- Le API di lettura devono rispettare ruoli owner/editor/viewer; ogni modifica finanziaria mantiene IDs e collegamenti F24.
- Non esporre dati sensibili a servizi esterni. Nessuna API Aruba.
- Eseguire `node --test --test-concurrency=1 tests/*.test.mjs` dopo ogni modifica. Lo stato Windows va testato su Windows, non inferito dai test Linux.
- Conservare sempre la cartella `Data/` durante aggiornamenti della sola `App/`.
