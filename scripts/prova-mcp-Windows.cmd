@echo off
setlocal
if "%~1"=="" (set "KURE_VAULT_PATH=%~dp0..\Kure\Data\Vault") else (set "KURE_VAULT_PATH=%~1")
for %%I in ("%KURE_VAULT_PATH%") do set "KURE_VAULT_PATH=%%~fI"
node "%~dp0..\services\mcp\src\doctor.mjs"
pause
