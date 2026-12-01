@echo off
setlocal
cd /d "%~dp0backend"

if not exist ".venv\Scripts\python.exe" (
  echo Backend virtual environment is missing. Run setup.bat first.
  exit /b 1
)
if not exist ".env" (
  echo backend\.env is missing. Copy backend\.env.example manually and set local secrets.
  exit /b 1
)

powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $c=[System.Net.Sockets.TcpClient]::new(); try {$a=$c.BeginConnect('127.0.0.1',8000,$null,$null); if(-not $a.AsyncWaitHandle.WaitOne(1000)){exit 8}; try {$c.EndConnect($a); if($c.Connected){Get-NetTCPConnection -State Listen -LocalPort 8000 -ErrorAction SilentlyContinue | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table -AutoSize; exit 9}} catch [System.Net.Sockets.SocketException] {if($_.Exception.SocketErrorCode -ne [System.Net.Sockets.SocketError]::ConnectionRefused){exit 8}}} finally {$c.Dispose()}"
if errorlevel 1 (
  echo Port 8000 is already in use or could not be checked. No process was stopped.
  echo Identify its owner from the owning terminal before starting another backend.
  exit /b 1
)

echo Migration target is the configured DATABASE_URL; its value is intentionally hidden.
choice /C YN /N /M "Run alembic upgrade head now? Review the target and back it up first. [Y/N] "
if errorlevel 2 goto check_revision
".venv\Scripts\python.exe" -m alembic upgrade head
if errorlevel 1 (
  echo Migration failed. Backend was not started.
  exit /b 1
)

:check_revision
".venv\Scripts\python.exe" -m alembic current | findstr /C:"0007_unique_sender_transaction_reference" >nul
if errorlevel 1 (
  echo Database is not at the current migration head. Backend was not started.
  echo Inspect and back up DATABASE_URL, then run python -m alembic upgrade head.
  exit /b 1
)

:start_api
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
