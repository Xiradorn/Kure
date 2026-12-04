# Kure su Android — online e offline

**Per modificare tutti i dati dal telefono:** usa la versione web responsive di Kure via HTTPS LAN, con PC host acceso, indirizzo e fingerprint verificati, stesso login e unico Vault.

Sorgenti: `clients/android/`. È un'app web installabile tramite Capacitor 8. Importa uno o più `.md` (o una cartella, dove supportata), visualizza movimenti, entrate, uscite e saldi per conto, senza alterare i file.

Il modello `www/kure-model.js` legge lo **schema reale Kure 1.3.1**: `occurred_on`, `kind`, `amount_cents` firmato, `account_id`, `opening_cents`. I giroconti non vengono considerati entrate/uscite. Test: `node --test clients/android/test/*.test.mjs` dalla radice.

## Costruzione Android

Opzione 1: repository GitHub privato → Actions → `Kure - Android offline reader APK (debug)` → `Run workflow` → scarica l'APK di debug come artifact.

Opzione 2: sul PC, con Node.js 22.21+, Android Studio 2025.2.1+ e SDK configurati:

```powershell
cd .\clients\android
npm install
npx cap add android
npx cap sync android
npx cap open android
```

Da Android Studio: Build → Build APK. Questa pipeline richiede rete per installare toolchain e dipendenze; l'APK **non è contenuto nel pacchetto sorgente**.

## Funzioni ancora non presenti

Il client è **sola lettura**: non salva nuove spese nel Vault del telefono, non integra login condiviso né Google Drive e non scrive file finanziari. La scelta multipla da file picker su Android può essere diversa dalla selezione cartella sul desktop. I dati demo sono indicati come tali. Non utilizzarlo come unico archivio.
