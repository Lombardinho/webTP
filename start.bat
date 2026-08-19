@echo off
setlocal
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%ProgramFiles(x86)%\nodejs;%LOCALAPPDATA%\Programs\node;%PATH%"

where node >nul 2>&1
if %errorlevel%==0 (
  node src\index.js
  exit /b %errorlevel%
)

echo Node.js nao foi encontrado. Instale LTS em https://nodejs.org e reinicie o Touch Portal.
pause
exit /b 1
