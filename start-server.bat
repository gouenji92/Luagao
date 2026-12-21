@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

title Luagao ST25 Dong Tien - Server (Port 3005)
echo ============================================================
echo   LUAGAO ST25 DONG TIEN - KHOI DONG SERVER (PORT 3005)
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [LOI] Khong tim thay Node.js trong PATH. Vui long cai Node.js truoc.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/3] Chua co node_modules, dang cai dat goi phu thuoc...
    call npm install --no-audit --no-fund
    if errorlevel 1 (
        echo [LOI] Cai dat goi phu thuoc that bai.
        pause
        exit /b 1
    )
)

if not exist ".next\BUILD_ID" (
    echo [2/3] Chua co ban build .next, dang build ung dung...
    call npm run build
    if errorlevel 1 (
        echo [LOI] Build ung dung that bai.
        pause
        exit /b 1
    )
)

echo [3/3] Dang chay server tai: http://localhost:3005
echo       Nhan Ctrl+C de dung server.
echo.
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3005"
call npm run start

if errorlevel 1 (
    echo.
    echo [LOI] Server dung dot ngot. Kiem tra cong 3005 co dang bi chiem dung khong.
    pause
    exit /b 1
)
