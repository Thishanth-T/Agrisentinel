@echo off
setlocal EnableDelayedExpansion
title AgriSentinel Enterprise Launcher
color 0A

echo.
echo  ============================================================
echo     AGRISENTINEL - Parametric Crop Insurance Platform
echo     Cross-Device Launcher: Desktop, Mobile, Tablet ^& LAN
echo  ============================================================
echo.

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\Agrisentinel"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"

if exist "C:\Program Files\nodejs\node.exe" set "PATH=C:\Program Files\nodejs;%PATH%"

call :FIND_PYTHON
if errorlevel 1 (
    echo  [ERROR] Could not find a working Python 3.10+ interpreter!
    echo  Run setup_env.bat or install Python from python.org.
    pause
    exit /b 1
)

echo  [0/4] Cleaning up any old AgriSentinel instances...
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":8000 " ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":3000 " ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":8501 " ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
ping -n 2 127.0.0.1 >nul

echo  [1/4] Checking backend & frontend dependencies...
"%PYTHON_BIN%" -c "import fastapi, uvicorn" >nul 2>&1
if errorlevel 1 (
    echo    Installing missing Python packages...
    "%PYTHON_BIN%" -m pip install -r "%ROOT_DIR%\requirements.txt"
)

if not exist "%FRONTEND_DIR%\node_modules" (
    where npm.cmd >nul 2>&1
    if not errorlevel 1 (
        echo    Installing frontend npm packages...
        pushd "%FRONTEND_DIR%"
        call npm.cmd install --legacy-peer-deps
        popd
    )
)

echo  [2/4] Starting FastAPI Backend on 0.0.0.0:8000...
start "AgriSentinel Backend (Port 8000)" cmd /k "cd /d "%BACKEND_DIR%" && "%PYTHON_BIN%" -m uvicorn backend:app --host 0.0.0.0 --port 8000 --reload"

ping -n 3 127.0.0.1 >nul

echo  [3/4] Starting Responsive UI Frontend on 0.0.0.0:3000...
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo  [WARNING] Node.js / npm not found! Frontend UI cannot start.
) else (
    start "AgriSentinel Frontend (Port 3000)" cmd /k "set PATH=C:\Program Files\nodejs;%PATH%&& cd /d "%FRONTEND_DIR%" && npm.cmd run dev"
)

ping -n 4 127.0.0.1 >nul

set "LAN_IP="
for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1 -ExpandProperty IPAddress)" 2^>nul`) do set "LAN_IP=%%i"

echo  [4/4] Opening UI in your default browser...
start "" "http://localhost:3000"

echo.
echo  ============================================================
echo     AGRISENTINEL PLATFORM STARTED!
echo  ============================================================
echo.
echo     This Laptop:        http://localhost:3000
if defined LAN_IP (
    echo     Phone / Tablet/LAN: http://%LAN_IP%:3000
    echo     Direct API / ESP32: http://%LAN_IP%:8000/docs
) else (
    echo     Backend API Docs:   http://localhost:8000/docs
)
echo.
echo     To stop all servers, run stop_agrisentinel.bat
echo  ============================================================
echo.
pause
exit /b 0

:FIND_PYTHON
set "PYTHON_BIN="
if defined VIRTUAL_ENV (
    if exist "%VIRTUAL_ENV%\Scripts\python.exe" (
        set "PYTHON_BIN=%VIRTUAL_ENV%\Scripts\python.exe"
        exit /b 0
    )
)
for %%P in (
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
    "C:\Python312\python.exe"
    "C:\Python311\python.exe"
    "C:\Python310\python.exe"
) do (
    if not defined PYTHON_BIN if exist %%~P (
        %%~P -c "import sys" >nul 2>&1
        if not errorlevel 1 set "PYTHON_BIN=%%~P"
    )
)
if defined PYTHON_BIN exit /b 0
for /f "delims=" %%I in ('where python 2^>nul') do (
    echo %%I | findstr /I "WindowsApps" >nul
    if errorlevel 1 if not defined PYTHON_BIN (
        "%%I" -c "import sys" >nul 2>&1
        if not errorlevel 1 set "PYTHON_BIN=%%I"
    )
)
if defined PYTHON_BIN exit /b 0
exit /b 1
