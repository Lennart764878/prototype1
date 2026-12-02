@echo off
rem Starts the app: builds and runs the Java server (OrderApp, port 8080) in the
rem background and opens the browser. This window closes by itself.
rem Needs Java 21 and Gradle. Run stop.bat to stop the server.
cd /d "%~dp0"

rem Already running? Then only open the browser.
netstat -ano | findstr /r /c:":8080 .*LISTENING" >nul && goto open

where java >nul 2>nul || (
  echo Java is not installed. Install Java 21 ^(https://adoptium.net/^), then run this file again.
  pause
  exit /b 1
)

rem Build the server, so it always matches the source code (fast after the first time)
where gradle >nul 2>nul && (
  echo Building the server...
  call gradle jar --quiet || (
    echo The build failed. See the messages above.
    pause
    exit /b 1
  )
)
if not exist build\libs\OrderApp.jar (
  echo Gradle is not installed and there is no built server yet.
  echo Install Gradle ^(https://gradle.org/install/^), then run this file again.
  pause
  exit /b 1
)

rem Start the server hidden, so no console window stays open
powershell -NoProfile -WindowStyle Hidden -Command "Start-Process -FilePath 'java' -ArgumentList '-jar','build/libs/OrderApp.jar' -WorkingDirectory '%CD%' -WindowStyle Hidden"

rem Wait until the server answers (at most 30 seconds)
powershell -NoProfile -Command "for ($i = 0; $i -lt 60; $i++) { try { (New-Object Net.Sockets.TcpClient('127.0.0.1', 8080)).Close(); exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1"

:open
start "" http://localhost:8080/
exit
