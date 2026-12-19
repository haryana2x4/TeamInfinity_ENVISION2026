@echo off
setlocal
cd /d "%~dp0"

if not exist "docs\data\bundle.js" (
  echo [StrikeSense] docs\data\bundle.js not found. Running python ai\run_all.py ...
  if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" ai\run_all.py
  ) else (
    python ai\run_all.py
  )
  if errorlevel 1 (
    echo [StrikeSense] Build failed. Ensure Python 3.10+ with numpy, pandas, scikit-learn, scipy is installed.
    pause
    exit /b 1
  )
)

echo [StrikeSense] Opening docs\index.html in default browser (100%% offline, zero network requests)...
start "" "%~dp0docs\index.html"
endlocal
