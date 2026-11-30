@echo off
set PATH=%PATH%;C:\Users\sammy_coord\.cargo\bin

echo.
echo ==========================================
echo  BUILDING SchMgt UniPort x64 (v0.0.1)
echo ==========================================
del /s /q src-tauri\*.db 2>nul
call ..\..\node_modules\.bin\tauri.cmd build
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] x64 build FAILED with code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)
echo [OK] x64 build COMPLETE

echo.
echo ==========================================
echo  BUILDING SchMgt UniPort x86 (v0.0.1)
echo ==========================================
call ..\..\node_modules\.bin\tauri.cmd build --target i686-pc-windows-msvc
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] x86 build FAILED with code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)
echo [OK] x86 build COMPLETE

echo.
echo [DONE] Desktop x64 and x86 builds finished successfully.

