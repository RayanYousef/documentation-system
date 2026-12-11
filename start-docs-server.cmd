@echo off
rem Starts the docs server (services/server/server.config.json) on http://localhost:4000 and opens it in the browser.
rem The server runs in its own window; close that window to stop it.
setlocal
cd /d "%~dp0"
set URL=http://localhost:4000/

rem Already running: just open it.
for /f %%c in ('curl -s -m 3 -o nul -w "%%{http_code}" %URL%') do set CODE=%%c
if "%CODE%"=="200" goto open

echo Building the server...
call npm run build -w @platform/contracts -w @platform/kernel -w @platform/theme -w @platform/content -w @platform/server
if errorlevel 1 (
  echo The build failed. See the messages above.
  pause
  exit /b 1
)

if not exist ".data\users.json" (
  echo No accounts yet. Add one in another window with:
  echo   npm run server -- add-user --users .data/users.json --email you@example.com --name "Your Name" --role editor
)

start "Docs server" cmd /k node services\server\dist\bin.js start --config services\server\server.config.json

echo Waiting for the site. The first start builds it, which takes about a minute...
set /a TRIES=0
:wait
timeout /t 3 /nobreak >nul
set CODE=
for /f %%c in ('curl -s -m 3 -o nul -w "%%{http_code}" %URL%') do set CODE=%%c
if "%CODE%"=="200" goto open
set /a TRIES+=1
if %TRIES% GEQ 200 (
  echo The site did not come up in 10 minutes. Look at the "Docs server" window for the reason.
  pause
  exit /b 1
)
goto wait

:open
echo Opening %URL%
start "" %URL%
endlocal
