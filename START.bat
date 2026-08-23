@echo off
TITLE AVC Attendance Management System - Setup & Launch
COLOR 0B

cls
echo.
echo  =====================================================
echo   AVC College of Engineering
echo   Smart Attendance Management System
echo  =====================================================
echo.
echo  This script will:
echo  [1] Install Backend (Node.js) dependencies
echo  [2] Install Frontend (Angular) dependencies
echo  [3] Seed the MongoDB database with demo users
echo  [4] Launch Backend server on http://localhost:5000
echo  [5] Launch Frontend on    http://localhost:4200
echo.
echo  REQUIREMENT: MongoDB must be running on port 27017
echo  =====================================================
echo.
pause

echo.
echo [1/5] Installing Backend Dependencies...
echo ---------------------------------------
cd /d "%~dp0Backend"
call npm install --prefer-offline
if errorlevel 1 (
    echo ERROR: Backend npm install failed!
    pause & exit /b 1
)
echo  Backend packages installed.

echo.
echo [2/5] Installing Frontend Dependencies...
echo -----------------------------------------
cd /d "%~dp0Frontend"
call npm install --prefer-offline
if errorlevel 1 (
    echo ERROR: Frontend npm install failed!
    pause & exit /b 1
)
echo  Frontend packages installed.

echo.
echo [3/5] Seeding MongoDB (users, dept passwords, subjects)...
echo -----------------------------------------------------------
cd /d "%~dp0Backend"
call node seed.js
echo  Database seeded!

echo.
echo [4/5] Starting Backend API Server (Port 5000)...
echo ------------------------------------------------
start "AVC Backend API" cmd /k "cd /d %~dp0Backend && node server.js"
timeout /t 3 /nobreak >nul

echo.
echo [5/5] Starting Angular Frontend (Port 4200)...
echo -----------------------------------------------
start "AVC Frontend" cmd /k "cd /d %~dp0Frontend && npx ng serve --host 0.0.0.0 --open"

echo.
echo  =====================================================
echo   PROJECT IS STARTING UP!
echo  =====================================================
echo.
echo   Backend API:  http://localhost:5000
echo   Frontend App: http://localhost:4200
echo.
echo  =====================================================
echo   DEMO LOGIN CREDENTIALS (Enter ID + Password)
echo  =====================================================
echo.
echo   Role         ID                    Password
echo   -----------  --------------------  ------------
echo   Student      810020104001          CSE@2026
echo   Faculty      FAC-CSE-001           CSE@2026
echo   Admin        ADM-001               CSE@2026
echo   Principal    INST-001              INST@2026
echo.
echo  =====================================================
echo   LOGIN = Enter ID in the "Enter Your ID" field
echo   PASSWORD = Department password shown above
echo  =====================================================
echo.
pause
