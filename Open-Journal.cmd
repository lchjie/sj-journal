@echo off
rem Desktop shortcut target: start the local server if it is not running, then open Chrome.
rem Always 127.0.0.1:8765 in Chrome: the ledger is stored per browser and per address.
setlocal
cd /d "%~dp0"
set "URL=http://127.0.0.1:8765/"
call :ready && goto open
start "SJ Journal server" /min cmd /c "%~dp0Start-Journal.cmd"
for /l %%i in (1,1,15) do (
  call :ready && goto open
  ping -n 2 127.0.0.1 >nul
)
echo SJ Journal did not start. Check the minimized "SJ Journal server" window for the error.
pause
exit /b 1

:open
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" (start "" "%CHROME%" "%URL%") else (start "" "%URL%")
exit /b 0

:ready
curl.exe -s -f --noproxy "*" --max-time 2 "%URL%" 2>nul | findstr /c:"SJ Journal" >nul
exit /b %errorlevel%
