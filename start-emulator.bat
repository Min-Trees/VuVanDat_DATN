@echo off
title [VDBUS TMS] MAY AO ANDROID PIXEL 5 & VDBUS DRIVER
echo =============================================================================
echo  [VDBUS TMS] DANG KHOI DONG MAY AO ANDROID PIXEL 5 TREN MAN HINH WINDOWS...
echo =============================================================================

set "PATH=D:\Application\flutter_windows_3.35.5-stable\flutter\bin;C:\Users\npmin\AppData\Local\Android\Sdk\platform-tools;C:\Users\npmin\AppData\Local\Android\Sdk\emulator;%PATH%"

set ADB="C:\Users\npmin\AppData\Local\Android\Sdk\platform-tools\adb.exe"
set EMULATOR="C:\Users\npmin\AppData\Local\Android\Sdk\emulator\emulator.exe"

echo [1/3] Bat cua so May ao Android Pixel 5...
start "" %EMULATOR% -avd Pixel_5

echo [2/3] Dang cho may ao boot hoan tat...
%ADB% wait-for-device

:WAIT_BOOT
timeout /t 2 /nobreak >nul
for /f "tokens=*" %%a in ('%ADB% shell getprop sys.boot_completed 2^>nul') do set BOOT_DONE=%%a
if not "%BOOT_DONE%"=="1" (
    echo   Dang nap he dieu hanh Android...
    goto WAIT_BOOT
)

echo [OK] May ao Android Pixel 5 da khoi dong xong!
echo [3/3] Thiet lap ket noi Port 5000 sang Backend API...
%ADB% -s emulator-5554 reverse tcp:5000 tcp:5000

echo.
echo =============================================================================
echo  [HOAN TAT] Dang build va khoi chay VDBus Driver App len May ao Pixel 5...
echo =============================================================================
cd /d "%~dp0mobile"
call flutter run -d emulator-5554
pause
