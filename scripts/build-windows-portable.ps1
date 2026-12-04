param(
 [string]$OutputDir = (Join-Path $PSScriptRoot '..\release'),
 [string]$RuntimeZip,
 [string]$ChecksumFile,
 [string]$IconEditor,
 [ValidateSet('x64','arm64')][string]$Architecture='x64'
)
$ErrorActionPreference='Stop'
if ($env:OS -ne 'Windows_NT') {throw 'Eseguire su Windows.'}
$ProgressPreference='SilentlyContinue'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$source=Join-Path $root 'Kure\App'
$pkg=Get-Content (Join-Path $source 'package.json') -Raw | ConvertFrom-Json
$electron=[string]$pkg.devDependencies.electron
if ($electron -notmatch '^\d+\.\d+\.\d+$') {throw 'Versione Electron non fissata'}
$runtime="electron-v$electron-win32-$Architecture.zip"
$url="https://github.com/electron/electron/releases/download/v$electron"
if ([bool]$RuntimeZip -ne [bool]$ChecksumFile) {throw 'Fornire insieme -RuntimeZip e -ChecksumFile, oppure nessuno dei due.'}
if ($RuntimeZip) {$RuntimeZip=(Resolve-Path -LiteralPath $RuntimeZip).Path;$ChecksumFile=(Resolve-Path -LiteralPath $ChecksumFile).Path}
if ($IconEditor) {$IconEditor=(Resolve-Path -LiteralPath $IconEditor).Path}
$null=New-Item -ItemType Directory -Force -Path $OutputDir
$output=(Resolve-Path -LiteralPath $OutputDir).Path
$name="Kure-v$($pkg.version)-Electron-$Architecture"
$dest=Join-Path $output $name
if (Test-Path -LiteralPath $dest) {throw "Destinazione gia esistente: $dest. Usa una nuova cartella; i dati non saranno sovrascritti."}
$temp=Join-Path $output ('.kure-build-'+[guid]::NewGuid().ToString())
$null=New-Item -ItemType Directory -Path $temp
try {
 if (!$RuntimeZip) {
  Write-Host "Scarico Electron $electron Windows $Architecture dal repository ufficiale..."
  $RuntimeZip=Join-Path $temp $runtime
  $ChecksumFile=Join-Path $temp 'SHASUMS256.txt'
  Invoke-WebRequest -UseBasicParsing -Uri "$url/SHASUMS256.txt" -OutFile $ChecksumFile
  Invoke-WebRequest -UseBasicParsing -Uri "$url/$runtime" -OutFile $RuntimeZip
 }
 $line=Get-Content -LiteralPath $ChecksumFile | Where-Object {$_ -match ('^[a-fA-F0-9]{64}\s+\*?'+[regex]::Escape($runtime)+'\s*$')} | Select-Object -First 1
 if (!$line) {throw "Checksum ufficiale del runtime $runtime non trovato"}
 $expected=($line -split '\s+')[0].ToUpperInvariant()
 $actual=(Get-FileHash -LiteralPath $RuntimeZip -Algorithm SHA256).Hash
 if ($expected -ne $actual) {throw 'Checksum Electron errato: interrotto'}
 Write-Host 'Checksum SHA-256 verificato.'
 $stage=Join-Path $temp 'distribution';$app=Join-Path $stage 'Kure\App';$data=Join-Path $stage 'Kure\Data'
 $null=New-Item -ItemType Directory -Path $app,$data -Force
 Expand-Archive -LiteralPath $RuntimeZip -DestinationPath $app
 foreach($file in @('electron.exe','electron_wer.dll','icudtl.dat','resources.pak','resources')){if(!(Test-Path (Join-Path $app $file))){throw "Runtime incompleto: $file"}}
 Rename-Item -LiteralPath (Join-Path $app 'electron.exe') -NewName 'Kure.exe'
 Rename-Item -LiteralPath (Join-Path $app 'electron_wer.dll') -NewName 'Kure_wer.dll'
 $exe=Join-Path $app 'Kure.exe'
 $resource=Join-Path $app 'resources\app';$null=New-Item -ItemType Directory -Path $resource
 foreach($n in @('electron','src','public','package.json','VERSIONE.txt')){Copy-Item -LiteralPath (Join-Path $source $n) -Destination $resource -Recurse}
 # Embed the original Kure icon before any runtime or GUI test. Editing PE resources
 # invalidates the original Authenticode signature; the final binary is not signed by Kure.
 $originalSignature=Get-AuthenticodeSignature -LiteralPath $exe
 $originalExeHash=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
 $ico=Join-Path $resource 'public\assets\kure.ico'
 if(!(Test-Path -LiteralPath $ico -PathType Leaf)){throw 'Icona originale Kure non trovata.'}
 $editorHash='3E7801DB1A5EDBEC91B49A24A094AAD776CB4515488EA5A4CA2289C400EADE2A'
 if(!$IconEditor){
  $IconEditor=Join-Path $temp 'rcedit-x64.exe'
  Write-Host 'Scarico rcedit 2.0.0 dal repository ufficiale Electron...'
  Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/electron/rcedit/releases/download/v2.0.0/rcedit-x64.exe' -OutFile $IconEditor
 }
 if((Get-FileHash -LiteralPath $IconEditor -Algorithm SHA256).Hash -ne $editorHash){throw 'Checksum SHA-256 rcedit non corrispondente.'}
 Write-Host 'Incorporo il torii originale in Kure.exe...'
 Write-Warning 'La modifica delle risorse EXE invalida la firma originale. Kure.exe non e firmato da Kure. Non disabilitare le protezioni Windows.'
 # rcedit is a Windows console application; capture its exit status immediately.
 & $IconEditor $exe --set-icon $ico
 if($LASTEXITCODE -ne 0){throw "rcedit fallito (codice $LASTEXITCODE)."}
 $finalExeHash=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
 if($finalExeHash -eq $originalExeHash){throw 'rcedit non ha modificato il binario.'}
 # Do not leave an alternative Electron welcome app in the distribution.
 $defaultApp=Join-Path $app 'resources\default_app.asar';if(Test-Path -LiteralPath $defaultApp){Remove-Item -LiteralPath $defaultApp}
 # The shared service resolver reads the same core inside resources/app, not a second copy.
 $services=Join-Path $stage 'services';$null=New-Item -ItemType Directory -Path $services
 Copy-Item -LiteralPath (Join-Path $root 'services\core-path.mjs') -Destination $services
 foreach($service in @('mcp','drive')){
  $target=Join-Path $services $service;$null=New-Item -ItemType Directory -Path $target
  Copy-Item -LiteralPath (Join-Path $root "services\$service\src") -Destination $target -Recurse
  $package=Join-Path $root "services\$service\package.json";if(Test-Path -LiteralPath $package){Copy-Item -LiteralPath $package -Destination $target}
 }
 $toolDir=Join-Path $stage 'scripts';$null=New-Item -ItemType Directory -Path $toolDir
 foreach($n in @('setup-codex-mcp.ps1','prova-mcp-Windows.cmd','recover-lock.mjs','testa-Windows.ps1','smoke-electron-runtime.mjs','smoke-electron-entry.cjs','crea-collegamento.ps1')){Copy-Item -LiteralPath (Join-Path $PSScriptRoot $n) -Destination $toolDir}
 Copy-Item -LiteralPath (Join-Path $root 'docs') -Destination $stage -Recurse
 Copy-Item -LiteralPath (Join-Path $root 'AGENTS.md') -Destination $stage
 Copy-Item -LiteralPath (Join-Path $root 'Kure\AGENTS.md') -Destination (Join-Path $stage 'Kure')
 Copy-Item -LiteralPath (Join-Path $root 'AVVIA-KURE.cmd') -Destination $stage
 Copy-Item -LiteralPath (Join-Path $root 'CREA-COLLEGAMENTO.cmd') -Destination $stage
 Set-Content -LiteralPath (Join-Path $data 'README.txt') -Value 'Archivio personale Kure. Non sovrascrivere Data durante gli aggiornamenti.' -Encoding UTF8
 Copy-Item -LiteralPath (Join-Path $root 'LEGGIMI-STANDALONE.md') -Destination (Join-Path $stage 'LEGGIMI.md')
 # Exercise actual bundled Node, crypto and app backend before publishing. No real Vault is used.
 Write-Host 'Verifico il runtime integrato con un archivio temporaneo...'
 $smokeDir=Join-Path $temp 'smoke';$null=New-Item -ItemType Directory -Path $smokeDir
 $oldMode=$env:ELECTRON_RUN_AS_NODE;$oldData=$env:PFM_DATA_DIR;$oldSmoke=$env:KURE_SMOKE_DIR
 try {
  $env:ELECTRON_RUN_AS_NODE='1';$env:PFM_DATA_DIR=Join-Path $smokeDir 'Data';$env:KURE_SMOKE_DIR=$smokeDir
  $smoke=Join-Path $toolDir 'smoke-electron-entry.cjs'
  # Hold the original .NET process handle until ExitCode has been read.
  # Start-Process with redirected output can lose the exit code on Windows.
  $si=New-Object System.Diagnostics.ProcessStartInfo
  $si.FileName=$exe
  $si.Arguments='"'+$smoke+'"'
  $si.WorkingDirectory=$app
  $si.UseShellExecute=$false
  $si.RedirectStandardOutput=$true
  $si.RedirectStandardError=$true
  $p=New-Object System.Diagnostics.Process
  $p.StartInfo=$si
  try {
   if(!$p.Start()){throw 'Impossibile avviare Electron in modalita Node'}
   $null=$p.Handle
   $stdout=$p.StandardOutput.ReadToEndAsync()
   $stderr=$p.StandardError.ReadToEndAsync()
   if(!$p.WaitForExit(90000)){
    & taskkill.exe /PID $p.Id /T /F | Out-Null
    throw 'Timeout verifica runtime Electron'
   }
   $code=$p.ExitCode
   Set-Content -LiteralPath (Join-Path $smokeDir 'exit-code.txt') -Value $code
   if($stdout.Wait(5000)){Set-Content -LiteralPath (Join-Path $smokeDir 'stdout.log') -Value $stdout.Result}
   if($stderr.Wait(5000)){Set-Content -LiteralPath (Join-Path $smokeDir 'stderr.log') -Value $stderr.Result}
   Write-Host "Codice uscita runtime: $code"
  } finally {$p.Dispose()}
  $proof=Join-Path $smokeDir 'success.json'
  if($code -ne 0 -or !(Test-Path -LiteralPath $proof)) {
   foreach($logName in @('stderr.log','stdout.log','entry.log')){
    $log=Join-Path $smokeDir $logName
    if(Test-Path -LiteralPath $log){Write-Host "--- $logName ---";Get-Content -LiteralPath $log | Write-Host}
   }
   throw 'Verifica runtime fallita: nessuna distribuzione pubblicata.'
  }
  $result=Get-Content -LiteralPath $proof -Raw | ConvertFrom-Json
  if(!$result.ok -or !$result.backend -or !$result.backupCrypto -or !$result.tlsCrypto -or !$result.mcp -or !$result.writerReleased){throw 'Risultato verifica runtime non valido'}
  Copy-Item -LiteralPath $proof -Destination (Join-Path $stage 'RUNTIME-CHECK.json')
 } finally {$env:ELECTRON_RUN_AS_NODE=$oldMode;$env:PFM_DATA_DIR=$oldData;$env:KURE_SMOKE_DIR=$oldSmoke}
 # Real Electron GUI checks using separate empty Vaults. No personal data is loaded.
 $nativeResults=@()
 $oldNative=$env:KURE_NATIVE_CHECK;$oldNativeDir=$env:KURE_NATIVE_CHECK_DIR
 $oldMode=$env:ELECTRON_RUN_AS_NODE;$oldData=$env:PFM_DATA_DIR
 try {
  Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
  foreach($mode in @('tray','quit')) {
   Write-Host "Verifico finestra Chromium e chiusura nativa: $mode..."
   $checkDir=Join-Path $temp "native-$mode"
   $null=New-Item -ItemType Directory -Path $checkDir
   Set-Content -LiteralPath (Join-Path $checkDir '.kure-native-check') -Value 'temporary release check'
   $env:KURE_NATIVE_CHECK=$mode;$env:KURE_NATIVE_CHECK_DIR=$checkDir;$env:PFM_DATA_DIR=Join-Path $checkDir 'Data'
   $native=Start-Process -FilePath $exe -WorkingDirectory $app -PassThru
   $null=$native.Handle
   if(!$native.WaitForExit(90000)){
    # Terminate only the staged Kure process tree, never the user's other instances.
    & taskkill.exe /PID $native.Id /T /F | Out-Null
    throw "Timeout verifica Electron nativa ($mode)"
   }
   $proof=Join-Path $checkDir 'success.json'
   if($native.ExitCode -ne 0 -or !(Test-Path -LiteralPath $proof)){
    $log=Join-Path $checkDir 'Data\logs\electron.log'
    if(Test-Path -LiteralPath $log){Get-Content -LiteralPath $log | Write-Host}
    throw "Verifica Electron nativa fallita ($mode). Nessuna distribuzione pubblicata."
   }
   $result=Get-Content -LiteralPath $proof -Raw | ConvertFrom-Json
   if(!$result.ok -or $result.electron -ne $electron -or $result.mode -ne $mode -or !$result.writerReleased -or !$result.electronLockReleased){throw 'Risultato verifica nativa non valido'}
   # Chromium can spawn renderer/GPU/utility subprocesses. Check the exact staged EXE path.
   $remaining=@()
   for($attempt=0;$attempt -lt 20;$attempt++){
    $remaining=@(Get-CimInstance Win32_Process -Filter "Name='Kure.exe'" | Where-Object {$_.ExecutablePath -and $_.ExecutablePath -eq $exe})
    if(!$remaining.Count){break}
    Start-Sleep -Milliseconds 500
   }
   if($remaining.Count){throw "Processi Kure della build ancora attivi dopo ${mode}: $($remaining.ProcessId -join ', ')"}
   $result | Add-Member -NotePropertyName remainingProcesses -NotePropertyValue 0
   $nativeResults+=$result
  }
  $nativeResults | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $stage 'NATIVE-CHECK.json') -Encoding UTF8
 } finally {
  $env:KURE_NATIVE_CHECK=$oldNative;$env:KURE_NATIVE_CHECK_DIR=$oldNativeDir
  $env:ELECTRON_RUN_AS_NODE=$oldMode;$env:PFM_DATA_DIR=$oldData
 }
 $signature=Get-AuthenticodeSignature -LiteralPath $exe
 Write-Host "Stato firma del binario finale: $($signature.Status)"
 $report=[ordered]@{kure=$pkg.version;electron=$electron;architecture=$Architecture;runtimeSHA256=$actual;runtimeSignature=[string]$originalSignature.Status;finalExeSignature=[string]$signature.Status;originalExeSHA256=$originalExeHash;finalExeSHA256=$finalExeHash;iconEmbedded=$true;iconSHA256=(Get-FileHash -LiteralPath $ico -Algorithm SHA256).Hash;resourceEditorSHA256=$editorHash;checkedAt=[DateTime]::UtcNow.ToString('o')}
 $report | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'BUILD-INFO.json') -Encoding UTF8
 if(Test-Path -LiteralPath $dest){throw 'Destinazione occupata durante la build; interrotto.'}
 Move-Item -LiteralPath $stage -Destination $dest
 Write-Host "Kure Electron pronto in: $dest"
 Write-Host "Avvio: $dest\Kure\App\Kure.exe"
 Write-Host 'Prova prima con dati demo. Nessun dato personale e stato copiato.'
} catch {
 $failure=$_
 # Preserve only diagnostics generated by this build, not the temporary Vault.
 $diagnostics=Join-Path $output ('diagnostica-'+[guid]::NewGuid().ToString('N'))
 try {
  $null=New-Item -ItemType Directory -Path $diagnostics
  $failure | Out-String | Set-Content -LiteralPath (Join-Path $diagnostics 'build-error.txt') -Encoding UTF8
  foreach($phase in @('smoke','native-tray','native-quit')){
   $phaseDir=Join-Path $temp $phase
   foreach($relative in @('stdout.log','stderr.log','entry.log','exit-code.txt','success.json','Data\logs\electron.log')){
    $log=Join-Path $phaseDir $relative
    if(Test-Path -LiteralPath $log -PathType Leaf){Copy-Item -LiteralPath $log -Destination (Join-Path $diagnostics ($phase+'-'+[IO.Path]::GetFileName($relative)))}
   }
  }
  Write-Host "Log conservati in: $diagnostics"
 } catch {Write-Warning "Impossibile salvare diagnostica: $_"}
 throw $failure
} finally {Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue}
