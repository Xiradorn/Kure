$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path "$PSScriptRoot/..")
$tests = @('Kure/App/tests/*.test.mjs','services/mcp/test/*.test.mjs','services/drive/test/*.test.mjs','clients/android/test/*.test.mjs')
foreach ($path in $tests) {
  $files = @(Get-ChildItem $path | ForEach-Object FullName)
  if (!$files.Count) { throw "Nessun test in $path" }
  & node --test @files
  if ($LASTEXITCODE -ne 0) { throw "Test falliti: $path" }
}
& node scripts/check-private-data.mjs
if ($LASTEXITCODE -ne 0) { throw 'Controllo dati personali fallito' }
