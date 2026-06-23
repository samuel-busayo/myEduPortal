@echo off
set PATH=%PATH%;C:\Users\sammy_coord\.cargo\bin

echo.
echo ==========================================
echo  BUILDING x64 (v1.0.7)
echo ==========================================
del /s /q src-tauri\*.db 2>nul
..\..\node_modules\.bin\tauri.cmd build
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] x64 build FAILED with code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)
echo [OK] x64 build COMPLETE

echo.
echo ==========================================
echo  BUILDING x86 (v1.0.7)
echo ==========================================
..\..\node_modules\.bin\tauri.cmd build --target i686-pc-windows-msvc
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] x86 build FAILED with code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)
echo [OK] x86 build COMPLETE

echo.
echo ==========================================
echo  VERIFYING OUTPUTS
echo ==========================================
dir src-tauri\target\release\bundle\nsis\*1.0.7* 2>&1
dir src-tauri\target\i686-pc-windows-msvc\release\bundle\nsis\*1.0.7* 2>&1

echo.
echo [DONE] Both builds finished successfully.
