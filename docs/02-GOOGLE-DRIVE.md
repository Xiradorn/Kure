# Snapshot cifrati e merge Google Drive

Chiudi Kure prima della pubblicazione da CLI. Usa una cartella Google Drive per desktop già disponibile localmente, separata da Data. Non sincronizzare direttamente il Vault aperto. Imposta `KURE_BACKUP_PASSWORD` solo per il processo e non salvarla in repository o script. Su PowerShell puoi acquisirla con Read-Host -AsSecureString e convertirla temporaneamente per invocare Node; rimuovi la variabile dopo l'uso.

```text
node services/drive/src/snapshots.mjs publish DATA_DIR DRIVE_FOLDER
node services/drive/src/snapshots.mjs list DRIVE_FOLDER
node services/drive/src/snapshots.mjs compare DATA_DIR SNAPSHOT.kurebak
node services/drive/src/snapshots.mjs restore SNAPSHOT.kurebak NEW_DATA_DIR
node services/drive/src/merge.mjs BASE.kurebak LOCAL.kurebak REMOTE.kurebak NEW_DATA_DIR
```

La fusione usa un antenato comune reale, non uno snapshot scelto a caso. Tutti gli snapshot devono usare la stessa passphrase. I conflitti vengono elencati e nessuna cartella risultato viene creata. Verificare sempre i saldi e il contenuto della cartella nuova prima di sostituire Data a Kure chiuso; conservare una copia precedente. La condivisione di una cartella Drive locale non implica una replica automatica del Vault aperto. Non usare il vecchio formato .kurebk del kit MCP per il flusso di snapshot: il formato raccomandato è .kurebak.
