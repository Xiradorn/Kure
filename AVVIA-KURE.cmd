@echo off
if not exist "%~dp0Kure\App\Kure.exe" (echo Runtime non assemblato. Esegui CREA-KURE-ELECTRON.cmd. & pause & exit /b 1)
start "" "%~dp0Kure\App\Kure.exe"
