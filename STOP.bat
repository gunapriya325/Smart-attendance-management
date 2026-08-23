@echo off
TITLE AVC - Stop All Servers
echo Stopping AVC Attendance Management Servers...
taskkill /F /FI "WINDOWTITLE eq AVC Backend API*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq AVC Frontend*" /T 2>nul
echo All servers stopped.
pause
