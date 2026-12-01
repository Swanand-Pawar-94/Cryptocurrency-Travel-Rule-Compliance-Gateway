@echo off
setlocal
cd /d "%~dp0"

powershell -NoProfile -Command "$ErrorActionPreference='Stop'; foreach($port in @(8000,5173)){$c=[System.Net.Sockets.TcpClient]::new(); try {$a=$c.BeginConnect('127.0.0.1',$port,$null,$null); if(-not $a.AsyncWaitHandle.WaitOne(1000)){exit 8}; try {$c.EndConnect($a); if($c.Connected){Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table -AutoSize; exit 9}} catch [System.Net.Sockets.SocketException] {if($_.Exception.SocketErrorCode -ne [System.Net.Sockets.SocketError]::ConnectionRefused){exit 8}}} finally {$c.Dispose()}}"
if errorlevel 1 (
  echo One or more expected ports are already in use or could not be checked.
  echo No existing process was stopped. Identify the listener before starting the project.
  exit /b 1
)

start "Northstar Backend" "%ComSpec%" /k call "%~dp0start_backend.bat"
timeout /t 2 /nobreak >nul
start "Northstar Frontend" "%ComSpec%" /k call "%~dp0start_frontend.bat"
echo Startup consoles opened. Backend: http://127.0.0.1:8000  Frontend: http://127.0.0.1:5173
