@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-windows-portable.ps1"
if errorlevel 1 (echo Build non completata. Controlla rete e messaggio precedente. Nessuna protezione Windows deve essere disabilitata. & pause & exit /b 1)
echo Apri la cartella release per avviare Kure.
start "" "%~dp0release"
pause
