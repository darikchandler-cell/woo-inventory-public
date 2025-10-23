@echo off
echo ============================================================
echo 🚀 Starting Woo Inventory - Full Stack
echo ============================================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ Node.js is not installed!
    echo 📥 Install from: https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js found
echo.

REM Install backend dependencies if needed
if not exist "backend\node_modules" (
    echo 📦 Installing backend dependencies...
    cd backend
    call npm install
    cd ..
    echo ✅ Backend dependencies installed
    echo.
)

REM Install frontend dependencies if needed
if not exist "node_modules" (
    echo 📦 Installing frontend dependencies...
    call npm install
    echo ✅ Frontend dependencies installed
    echo.
)

echo 🚀 Starting servers...
echo.
echo Backend will run on: http://localhost:3001
echo Frontend will run on: http://localhost:5173
echo.
echo Press Ctrl+C to stop both servers
echo.
echo ============================================================
echo.

REM Start both servers
start "Backend Proxy" cmd /k "cd backend && npm start"
timeout /t 2 /nobreak >nul
start "Frontend App" cmd /k "npm run dev"

echo.
echo ✅ Both servers started in separate windows!
echo.
pause
