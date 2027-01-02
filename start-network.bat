@echo off
REM Like start.bat, but other computers and phones on the same Wi-Fi can open the site too.
echo On the other device type http:// and the IPv4 address below and :8000   (close this window to stop)
cd /d "%~dp0"
set HOST=0.0.0.0
ipconfig | findstr /c:"IPv4"
start "" http://localhost:8000
python server.py
