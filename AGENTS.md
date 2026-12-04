# Kure — istruzioni Codex / AI engineering

- Codice applicativo in `Kure/App/` (v1.5.1-rc.3 Electron Standalone). Nel pacchetto assemblato il core è in `Kure/App/resources/app/src/core/`.
- Archivio `Kure/Data/Vault/`: **solo Markdown**; nessuna duplicazione SQLite nel normale funzionamento.
- Gli importatori XML/PDF devono estrarre schede Markdown permanenti; non conservare gli originali automaticamente.
- Qualsiasi modifica a saldo, fatture, F24 e giroconti deve mantenere gli ID esistenti, i segni degli importi e i vincoli tra record.
- Schema: account `id`, `opening_cents`, `track_balance`; movimenti `occurred_on`, `kind`, `amount_cents` firmato, `account_id`; fatture `total_cents` e `file_sha256`.
- Non accedere a `Data/security`, `users.json` o a dati personali senza consenso esplicito; non committarli o pubblicarli in CI.
- `services/mcp` è read-only e locale: preservare questa proprietà finché l'utente non approva la scrittura.
- `services/drive` crea **backup cifrati immutabili**, non sync 2-way. Non sostituire i Vault automaticamente e non eliminare file d'origine.
- `clients/android` è sola lettura; i documenti non vanno inviati a server esterni.
- L’unica distribuzione Windows prevista è la cartella Electron portable; non reintrodurre il launcher Go/Edge.
- Prima di ogni cambiamento eseguire `scripts/test-all.sh` (o `.ps1`); per i binari serve verifica sull'OS bersaglio.
- Nessuna dipendenza esterna Aruba; la rete LAN è disabilitata per impostazione iniziale.
- NON dichiarare production-ready/EXE Windows verificato/APK Android verificato senza prove reali.
