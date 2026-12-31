@echo off
setlocal
powershell.exe -NoLogo -NoProfile -NonInteractive -File "%~dp0source\package.ps1"
set "result=%ERRORLEVEL%"
if /i not "%~1"=="--quiet" pause
exit /b %result%
