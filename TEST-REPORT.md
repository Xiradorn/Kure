# Kure 1.5.1 RC3 — rapporto di verifica

## Base e modifiche

Base effettiva: Kure-v1.5.1-RC2-Electron-Standalone.zip, più la correzione cumulativa dell'assemblatore già usata dall'utente. Il sorgente applicativo, il frontend, le API, la logica contabile, il Vault Markdown e i servizi MCP/Drive sono preservati. La versione RC3 integra l'icona torii originale nell'EXE tramite rcedit 2.0.0 con SHA-256 fissato, prima dei controlli di runtime. Il launcher applica ExecutionPolicy Bypass al solo processo. La build conserva diagnostica, non sovrascrive le distribuzioni esistenti e non copia dati reali.

## Verifiche effettivamente eseguite qui (Linux, Node 22.16.0)

| Suite | Esito |
|---|---:|
| Applicazione e regressioni desktop | 52/52 |
| MCP | 14/14 |
| Drive backup/merge | 5/5 |
| Android modello dati | 5/5 |
| Totale | 76/76 |

Controllo assenza dati personali: superato. `TEST-LOG.txt` contiene l'esito reale. Le suite Node non validano sintassi PowerShell, rcedit o GUI Windows nativa.

## Verifiche da fare su Windows

Il precedente assemblatore RC2 corretto ha prodotto una versione che l'utente riferisce essere funzionante. La RC3 non è stata assemblata né eseguita qui: il download del runtime Windows è inaccessibile e non sono disponibili PowerShell Windows o un esecutore Windows. L'integrazione dell'icona, la firma finale e le verifiche di runtime e GUI saranno eseguite dall'assemblatore. La modifica delle risorse EXE invalida la firma originale; non viene applicata una firma Kure. Non disabilitare le protezioni di Windows.

Questo ZIP è il progetto cumulativo con assemblatore automatico, non una distribuzione con runtime già incluso. Una volta assemblata, l'intera cartella release è portable e non richiede una nuova build per ogni avvio. Il collaudo con il Vault reale va effettuato su una copia. Android APK e sincronizzazione Drive automatica bidirezionale restano fuori ambito.
