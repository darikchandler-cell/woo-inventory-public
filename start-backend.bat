@echo off
REM Start Backend Only
REM Use this if you already have frontend running

echo.
echo ========================================
echo 🚀 Starting Backend Server
echo ========================================
echo.

REM Change to backend directory
cd backend

REM Check if node_modules exists
if not exist "node_modules\" (
    echo 📦 Installing dependencies (first time only)...
    call npm install
    echo.
)

REM Start the server
echo 🚀 Starting server on port 3001...
echo.
echo Keep this terminal open!
echo Backend must stay running for WooCommerce sync.
echo.
echo Press Ctrl+C to stop
echo.
call npm start

pause
