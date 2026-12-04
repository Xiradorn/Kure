param([Parameter(Mandatory=$true)][string]$VaultPath)
$ErrorActionPreference='Stop'
if (!(Get-Command 'codex' -ErrorAction SilentlyContinue)) {throw 'Codex CLI non trovato. Installa e configura Codex prima di eseguire questo script.'}
if (!(Get-Command 'node' -ErrorAction SilentlyContinue)) {throw 'Node.js 22+ non trovato.'}
$resolved=(Resolve-Path $VaultPath).Path
if (!(Test-Path (Join-Path $resolved '.kure-vault.json'))) {throw 'Il percorso deve indicare Data\Vault e contenere .kure-vault.json'}
$server=(Resolve-Path (Join-Path $PSScriptRoot '..\services\mcp\src\server.mjs')).Path
Write-Host "L'MCP potrà leggere i file finanziari nel Vault $resolved"
$confirm=Read-Host 'Confermi installazione MCP privato Kure (scrivi SI)'
if ($confirm -ne 'SI') {Write-Host 'Annullato';exit 0}
& codex mcp add kure-vault --env "KURE_VAULT_PATH=$resolved" -- node "$server"
if ($LASTEXITCODE -ne 0) {throw 'Codex non ha accettato la configurazione'}
& codex mcp list
