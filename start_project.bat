@echo off
setlocal EnableExtensions

title CICShield AI - Project Launcher

echo ============================================================
echo   CICShield AI - Full-Stack Local Launcher (Windows)
echo ============================================================
echo.

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"
pushd "%ROOT_DIR%" || (
    echo [ERROR] Failed to switch to project root: "%ROOT_DIR%"
    pause
    exit /b 1
)

if not exist "backend\start_backend.bat" (
    echo [ERROR] Missing backend startup script: "%ROOT_DIR%\backend\start_backend.bat"
    pause
    exit /b 1
)

if not exist "package.json" (
    echo [ERROR] Missing frontend package.json in "%ROOT_DIR%"
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js / npm was not found in PATH.
    echo         Please install Node.js 18+ LTS from https://nodejs.org/ and retry.
    pause
    exit /b 1
)

if not exist ".env" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
        echo [INFO] Created root .env from .env.example (VITE_API_BASE_URL=http://localhost:8000).
    )
)

echo [1/2] Launching FastAPI Backend in a separate window (port 8000)...
start "CICShield AI - Backend (Port 8000)" /D "%ROOT_DIR%\backend" cmd /k "call start_backend.bat"

echo [2/2] Launching React / Vite Frontend in a separate window (port 3000)...
start "CICShield AI - Frontend (Port 3000)" /D "%ROOT_DIR%" cmd /k "(if not exist node_modules\.bin\vite.cmd (echo [INFO] Installing frontend dependencies... & call npm install)) & (if exist node_modules\.bin\vite.cmd (echo [INFO] Starting CICShield AI frontend on http://localhost:3000 ... & call npm run dev) else (echo [ERROR] Frontend dependency installation failed.))"

echo.
echo ============================================================
echo   Both services have been launched in separate windows!
echo.
echo   Frontend Dashboard : http://localhost:3000
echo   Backend Health     : http://localhost:8000/health
echo   Backend API Docs   : http://localhost:8000/docs
echo.
echo   Wait a few seconds for both terminals to finish starting,
echo   then open http://localhost:3000 in your browser.
echo ============================================================
echo.
pause
popd
exit /b 0
