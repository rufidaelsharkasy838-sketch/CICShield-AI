@echo off
setlocal EnableExtensions

title CICShield AI - FastAPI Backend

echo ============================================================
echo   CICShield AI - FastAPI Backend Startup
echo ============================================================
echo.

REM 1. Automatically detect the backend directory
set "BACKEND_DIR=%~dp0"
if "%BACKEND_DIR:~-1%"=="\" set "BACKEND_DIR=%BACKEND_DIR:~0,-1%"
pushd "%BACKEND_DIR%" || (
    echo [ERROR] Failed to switch to backend directory: "%BACKEND_DIR%"
    pause
    exit /b 1
)
echo [INFO] Backend directory: "%BACKEND_DIR%"

REM 2. Locate Python (prefer py -3 launcher, fallback to python)
set "SYS_PYTHON="
py -3 --version >nul 2>&1
if not errorlevel 1 (
    set "SYS_PYTHON=py -3"
) else (
    python --version >nul 2>&1
    if not errorlevel 1 (
        set "SYS_PYTHON=python"
    )
)

REM 3. Activate existing .venv or create it automatically if missing
if exist ".venv\Scripts\python.exe" (
    echo [OK] Found existing virtual environment: .venv
    goto :activate_venv
)

if "%SYS_PYTHON%"=="" (
    echo [ERROR] Python 3 was not found in PATH and .venv does not exist.
    echo         Please install Python 3.10 - 3.12 and check "Add Python to PATH".
    pause
    exit /b 1
)

echo [INFO] .venv not found. Creating virtual environment...
%SYS_PYTHON% -m venv .venv
if errorlevel 1 (
    echo [ERROR] Failed to create virtual environment in "%BACKEND_DIR%\.venv".
    pause
    exit /b 1
)
echo [OK] Virtual environment created successfully.

:activate_venv
if not exist ".venv\Scripts\activate.bat" (
    echo [ERROR] Virtual environment activation script not found: ".venv\Scripts\activate.bat"
    pause
    exit /b 1
)

call ".venv\Scripts\activate.bat"
if errorlevel 1 (
    echo [ERROR] Failed to activate .venv virtual environment.
    pause
    exit /b 1
)
echo [OK] Activated virtual environment (.venv).

REM 4. Install requirements.txt only if needed
if not exist "requirements.txt" (
    echo [ERROR] requirements.txt not found in "%BACKEND_DIR%".
    pause
    exit /b 1
)

".venv\Scripts\python.exe" -c "import fastapi, uvicorn, pydantic, joblib, numpy, pandas, sklearn, lightgbm, dotenv, httpx" >nul 2>&1
if not errorlevel 1 (
    echo [OK] Required Python dependencies are already installed.
    goto :check_env
)

echo [INFO] Installing missing dependencies from requirements.txt...
".venv\Scripts\python.exe" -m pip install --upgrade pip
if errorlevel 1 (
    echo [WARN] pip upgrade returned a non-zero status; continuing with existing pip...
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
    echo [ERROR] Failed to install backend dependencies from requirements.txt.
    pause
    exit /b 1
)
echo [OK] Backend dependencies installed successfully.

:check_env
if not exist ".env" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
        echo [INFO] Created backend\.env from backend\.env.example.
    )
)

REM 5. Verify model artifacts exist in backend\artifacts
echo [INFO] Verifying trained ML artifacts...
if not exist "artifacts" (
    echo [ERROR] Artifacts folder missing: "%BACKEND_DIR%\artifacts"
    pause
    exit /b 1
)
if not exist "artifacts\models\cicshield_models.joblib" (
    echo [ERROR] Missing trained model bundle:
    echo         "%BACKEND_DIR%\artifacts\models\cicshield_models.joblib"
    pause
    exit /b 1
)
if not exist "artifacts\models\model_metadata.json" (
    echo [ERROR] Missing model metadata file:
    echo         "%BACKEND_DIR%\artifacts\models\model_metadata.json"
    pause
    exit /b 1
)
echo [OK] Verified cicshield_models.joblib and model_metadata.json in backend\artifacts.

if not exist "artifacts\evaluation_metrics.json" (
    echo [WARN] Optional evaluation_metrics.json not found; performance benchmarks may be unavailable.
)

REM 6. Start FastAPI using uvicorn on port 8000 and keep terminal open
echo.
echo ============================================================
echo   Starting CICShield AI FastAPI server on port 8000...
echo   API Health : http://localhost:8000/health
echo   API Docs   : http://localhost:8000/docs
echo   Press Ctrl+C to stop the backend server.
echo ============================================================
echo.

".venv\Scripts\python.exe" -m uvicorn main:app --host 0.0.0.0 --port 8000
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if not "%EXIT_CODE%"=="0" (
    echo [ERROR] FastAPI backend exited with error code %EXIT_CODE%.
    echo         If port 8000 is already in use, close the conflicting process and retry.
) else (
    echo [INFO] FastAPI backend stopped cleanly.
)

echo.
pause
popd
exit /b %EXIT_CODE%
