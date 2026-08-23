@echo off
TITLE AVC Attendance Management — Running
COLOR 0A
cls

echo.
echo  ============================================================
echo   AVC College of Engineering - Attendance Management System
echo  ============================================================
echo.
echo  Checking prerequisites...
echo.

:: Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Node.js is not installed!
    echo  Please download from: https://nodejs.org
    pause & exit /b 1
)
for /f "tokens=*" %%i in ('node --version') do set NODE_VER=%%i
echo  [OK] Node.js %NODE_VER% found

:: Check MongoDB
sc query MongoDB >nul 2>&1
if errorlevel 1 (
    echo  [WARNING] MongoDB service not detected as a Windows service.
    echo  Make sure MongoDB is running manually before continuing.
    echo  (mongod.exe must be running on port 27017)
    echo.
    pause
)

echo.
echo  ============================================================
echo   STEP 1: Installing Backend dependencies...
echo  ============================================================
cd /d "%~dp0Backend"
call npm install
if errorlevel 1 (
    echo  [ERROR] Backend install failed. Check your internet connection.
    pause & exit /b 1
)
echo  [OK] Backend dependencies installed.

echo.
echo  ============================================================
echo   STEP 2: Installing Frontend dependencies...
echo  ============================================================
cd /d "%~dp0Frontend"
call npm install
if errorlevel 1 (
    echo  [ERROR] Frontend install failed.
    pause & exit /b 1
)
echo  [OK] Frontend dependencies installed.

echo.
echo  ============================================================
echo   STEP 3: Seeding database (users, subjects, passwords)...
echo  ============================================================
cd /d "%~dp0Backend"
call node seed.js
if errorlevel 1 (
    echo  [WARNING] Seed may have failed. Check MongoDB connection.
) else (
    echo  [OK] Database seeded successfully.
)

echo.
echo  ============================================================
echo   STEP 4: Starting Backend API on http://localhost:5000
echo  ============================================================
start "AVC - Backend API (port 5000)" cmd /k "cd /d %~dp0Backend && echo Starting Backend API... && node server.js"
echo  [OK] Backend starting in new window...

:: Wait for backend to initialize
timeout /t 4 /nobreak >nul

echo.
echo  ============================================================
echo   STEP 5: Starting Angular Frontend on http://localhost:4200
echo  ============================================================
start "AVC - Frontend (port 4200)" cmd /k "cd /d %~dp0Frontend && echo Starting Angular... && npx ng serve --open"
echo  [OK] Frontend starting in new window...

echo.
echo  ============================================================
echo   PROJECT IS NOW RUNNING!
echo  ============================================================
echo.
echo   Backend  : http://localhost:5000
echo   Frontend : http://localhost:4200  (browser will open)
echo.
echo  ============================================================
echo   LOGIN CREDENTIALS (NEW SYSTEM - Enter ID + Dept Password)
echo  ============================================================
echo.
echo   Role          Enter Your ID         Password
  echo   -----------   --------------------  ------------------
  echo   Student       810020104001          CSE S@2026
  echo   Student (IT)  810020110001          IT S@2026
  echo   Faculty       FAC-CSE-001           CSE F@2026
  echo   Admin         ADM-001               CSE A@2026
  echo   Institution   INST-001              AVC i@2026
  echo.
  echo  PASSWORD FORMAT:
  echo   Student     ^: {DEPT} S@2026  e.g. CSE S@2026
  echo   Faculty     ^: {DEPT} F@2026  e.g. CSE F@2026
  echo   Admin       ^: {DEPT} A@2026  e.g. CSE A@2026
  echo   Institution ^: AVC i@2026
echo.
echo  ============================================================
echo   You can close this window. Servers run in their own windows.
echo   To stop all servers: run STOP.bat
echo  ============================================================
echo.
pause
