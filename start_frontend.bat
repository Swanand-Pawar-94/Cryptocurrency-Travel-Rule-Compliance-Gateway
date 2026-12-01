@echo off
setlocal
cd /d "%~dp0frontend"

if not exist "node_modules\.bin\vite.cmd" (
  echo Frontend dependencies are missing. Run setup.bat first.
  exit /b 1
)

powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $c=[System.Net.Sockets.TcpClient]::new(); try {$a=$c.BeginConnect('127.0.0.1',5173,$null,$null); if(-not $a.AsyncWaitHandle.WaitOne(1000)){exit 8}; try {$c.EndConnect($a); if($c.Connected){Get-NetTCPConnection -State Listen -LocalPort 5173 -ErrorAction SilentlyContinue | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table -AutoSize; exit 9}} catch [System.Net.Sockets.SocketException] {if($_.Exception.SocketErrorCode -ne [System.Net.Sockets.SocketError]::ConnectionRefused){exit 8}}} finally {$c.Dispose()}"
if errorlevel 1 (
  echo Port 5173 is already in use or could not be checked. No process was stopped.
  echo Identify the Vite owner and reuse or stop it from its owning terminal.
  exit /b 1
)

call npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
