@echo off
setlocal EnableDelayedExpansion
title AgriSentinel - One-Time Environment Setup
color 0B

echo ============================================================
echo   AGRISENTINEL - AUTOMATIC SETUP ^& INSTALLER
echo ============================================================
echo.

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

if exist "C:\Program Files\nodejs\node.exe" set "PATH=C:\Program Files\nodejs;%PATH%"

echo [1/4] Locating real Python 3.10+ interpreter...
call :FIND_PYTHON
if errorlevel 1 (
    echo [ERROR] No working Python 3.10+ installation was found!
    echo Install Python from https://www.python.org/downloads/ and check "Add Python to PATH".
    pause
    exit /b 1
)
echo   Using Python: %PYTHON_BIN%

echo [2/4] Installing Python backend dependencies...
"%PYTHON_BIN%" -m pip install --upgrade pip
"%PYTHON_BIN%" -m pip install -r "%ROOT_DIR%\requirements.txt"

echo [3/4] Initializing environment config...
if not exist "%ROOT_DIR%\.env" (
    if exist "%ROOT_DIR%\.env.example" (
        copy "%ROOT_DIR%\.env.example" "%ROOT_DIR%\.env" >nul
        echo   Created .env from .env.example
    )
)
if not exist "%ROOT_DIR%\Agrisentinel\.env" (
    if exist "%ROOT_DIR%\Agrisentinel\.env.example" (
        copy "%ROOT_DIR%\Agrisentinel\.env.example" "%ROOT_DIR%\Agrisentinel\.env" >nul
    )
)

echo [4/4] Checking Node.js for Animated React Frontend...
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [NOTE] npm/Node.js not detected in PATH.
    echo Backend APIs and Streamlit dashboard will function normally.
    echo To use the React UI on port 3000 across all devices, install Node.js LTS from https://nodejs.org/
) else (
    echo   Installing frontend npm packages...
    pushd "%ROOT_DIR%\frontend"
    call npm.cmd install --legacy-peer-deps
    popd
)

echo.
echo ============================================================
echo   SETUP COMPLETE!
echo   To launch AgriSentinel anytime, double-click:
echo     start_agrisentinel.bat
echo ============================================================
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
