@echo off
setlocal
set PATH=%PATH%;C:\Users\sammy_coord\.cargo\bin
set "VERSION=2.0.7"
for /f "delims=" %%v in ('node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).version)" "%~dp0package.json" 2^>nul') do set "VERSION=%%v"

echo.
echo ==========================================
echo  BUILDING x64 (v%VERSION%)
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
echo  BUILDING x86 (v%VERSION%)
echo ==========================================
call ..\..\node_modules\.bin\tauri.cmd build --target i686-pc-windows-msvc
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] x86 build FAILED with code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)
echo [OK] x86 build COMPLETE

echo.
echo ==========================================
echo  VERIFYING OUTPUTS
echo ==========================================
dir src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\*%VERSION%* 2>&1
dir src-tauri\target\release\bundle\nsis\*%VERSION%* 2>&1
dir src-tauri\target\i686-pc-windows-msvc\release\bundle\nsis\*%VERSION%* 2>&1

echo.
echo [DONE] Both builds (v%VERSION%) finished successfully.
