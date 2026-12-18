@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Ridgeglass Optics - Catalog preview
cd /d "%~dp0" || goto folder
if not exist "scripts\preview.mjs" goto folder
if not exist "preview\server.js" goto source
if not exist "preview\.next\BUILD_ID" goto folder
if not exist "preview\data\catalog.json" goto folder
if not exist "preview\node_modules\next\package.json" goto folder
goto ready
:source
if not exist "package-lock.json" goto folder
if not exist "data\catalog.json" goto folder
if not exist "node_modules\next\dist\bin\next" goto setup
if not exist ".next\BUILD_ID" goto setup
:ready
if not exist ".runtime" mkdir ".runtime"
if not exist ".runtime" goto notwritable
set "LOG=%CD%\.runtime\startup.log"
echo [%DATE% %TIME%] Starting Ridgeglass Optics>>"%LOG%"
if errorlevel 1 goto notwritable
echo Starting the updated Ridgeglass Optics catalog.
echo Keep this window open. The address will be printed below.
echo Startup log is "%LOG%"
set "NODEBIN=node.exe"
if exist "%ProgramFiles%\nodejs\node.exe" set "NODEBIN=%ProgramFiles%\nodejs\node.exe"
"%NODEBIN%" -e "console.log(process.version);process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" >>"%LOG%" 2>&1
if errorlevel 1 goto version
set "NODE_ENV=production"
"%NODEBIN%" "%CD%\scripts\preview.mjs"
if errorlevel 1 goto fail
exit /b 0
:setup
echo Run npm.cmd ci --include=dev and then npm.cmd run build in "%CD%" before launching the Git checkout.
goto stop
:version
echo Node.js 24 or newer is required. Install it and reopen this launcher.
echo Node.js 24 or newer required.>>"%LOG%"
goto stop
:folder
echo The complete Ridgeglass folder is required.
echo Extract the whole ZIP first. Open Start-Ridgeglass.cmd beside the preview and scripts folders.
echo Current folder is "%~dp0"
goto stop
:notwritable
echo Unable to write the database and log here. Extract the whole project to a writable folder.
goto stop
:fail
echo Ridgeglass stopped. Check the message above and the log in "%LOG%".
:stop
pause
exit /b 1
