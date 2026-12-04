param([Parameter(Mandatory=$true)][string]$KureExe)
$ErrorActionPreference='Stop'
if(!(Test-Path $KureExe)){throw 'Kure.exe non trovato'}
Write-Host 'Avvio Kure. Verifica UI e menu vicino all orologio.'
$p=Start-Process -FilePath $KureExe -PassThru
Write-Host ('PID launcher Kure: '+$p.Id)
Write-Host 'Chiudi dalla X o da Esci completamente. Poi premi INVIO qui per la verifica.'
Read-Host | Out-Null
$p.Refresh()
if($p.HasExited){Write-Host 'OK: il processo Kure.exe avviato si è chiuso.'}
else{Write-Warning ('Kure.exe è ancora in esecuzione (PID '+$p.Id+'). Non viene terminato automaticamente.')}
Write-Host 'Ora controlla in Gestione attività il relativo backend Node/Electron (non terminare processi generici di altre applicazioni).'
