$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$exe=Join-Path $root 'Kure\App\Kure.exe'
$ico=Join-Path $root 'Kure\App\resources\app\public\assets\kure.ico'
if (!(Test-Path -LiteralPath $exe) -or !(Test-Path -LiteralPath $ico)) {throw 'Eseguire dalla cartella Electron assemblata.'}
$shell=New-Object -ComObject WScript.Shell
$linkPath=Join-Path $root 'Kure.lnk'
if(Test-Path -LiteralPath $linkPath){throw 'Collegamento gia esistente; rimuoverlo manualmente se si vuole ricrearlo.'}
$link=$shell.CreateShortcut($linkPath);$link.TargetPath=$exe;$link.WorkingDirectory=(Split-Path $exe);$link.IconLocation="$ico,0";$link.Save()
Write-Host "Collegamento creato: $linkPath"
