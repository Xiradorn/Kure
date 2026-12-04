# Collegamento di Kure Vault a Codex

Il server `services/mcp/src/server.mjs` è **locale, STDIO e di sola lettura**. Non avvia porte LAN e rifiuta l'accesso a `Data/security/`, agli hash delle password e ai token delle sessioni.

## Windows (consigliato)

Da PowerShell, con Codex CLI già installato:

```powershell
.\scripts\setup-codex-mcp.ps1 -VaultPath 'C:\percorso\Kure\Data\Vault'
```

Il comando richiede un consenso esplicito, poi registra l'MCP. Verifica con `codex mcp list`.

## Configurazione manuale

```toml
[mcp_servers.kure-vault]
command = "node"
args = ["C:/Kure-Source/services/mcp/src/server.mjs"]
env = { KURE_VAULT_PATH = "C:/Kure/Data/Vault" }
```

Sostituisci i percorsi con quelli reali sul PC. Percorsi locali: non esporre via rete o servizi cloud. Gli strumenti sono `kure_inventory`, `kure_list`, `kure_read`, `kure_search`, `kure_validate`, `kure_monthly_totals` e `kure_accounts`.

Il componente interpreta **lo schema Markdown della v1.3.1** (`occurred_on`, `kind`, importi con segno), verificato contro un Vault scritto dal motore di Kure. Non calcola automaticamente F24 fiscali né esegue operazioni finanziarie.

Se vuoi usare funzioni di scrittura MCP, richiederanno approvazioni esplicite e nuove verifiche. Al momento non sono disponibili.
