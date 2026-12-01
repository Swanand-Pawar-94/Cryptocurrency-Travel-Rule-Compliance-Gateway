@echo off
setlocal
cd /d "%~dp0"

where py >nul 2>nul
if errorlevel 1 (
  echo Python launcher "py" was not found. Install Python 3 and retry.
  exit /b 1
)
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo npm.cmd was not found. Install Node.js and retry.
  exit /b 1
)

if not exist "backend\.venv\Scripts\python.exe" (
  py -3 -m venv "backend\.venv"
  if errorlevel 1 exit /b 1
)

call "backend\.venv\Scripts\activate.bat"
python -m pip install -r "backend\requirements.txt"
if errorlevel 1 exit /b 1

pushd "frontend"
call npm.cmd ci
if errorlevel 1 (
  popd
  exit /b 1
)
popd

echo Dependencies are installed.
echo Configure backend\.env using backend\.env.example. This script does not copy or overwrite secrets.
echo Review and back up the configured database before running Alembic migrations.
exit /b 0
