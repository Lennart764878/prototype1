@echo off
rem Stops the Java server that start.bat started (port 8080).
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":8080 .*LISTENING"') do taskkill /pid %%p /f >nul 2>nul
exit
