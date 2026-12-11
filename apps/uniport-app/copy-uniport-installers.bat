@echo off
setlocal enabledelayedexpansion
set "VERSION=0.0.6"
for /f "delims=" %%v in ('node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).version)" "%~dp0package.json" 2^>nul') do set "VERSION=%%v"

set "ROOT_APP=%~dp0"
if "%ROOT_APP:~-1%"=="\" set "ROOT_APP=%ROOT_APP:~0,-1%"

set "SRC_X64_EXE=%ROOT_APP%\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\SchMgt UniPort_%VERSION%_x64-setup.exe"
set "SRC_X86_EXE=%ROOT_APP%\src-tauri\target\i686-pc-windows-msvc\release\bundle\nsis\SchMgt UniPort_%VERSION%_x86-setup.exe"

if not exist "%SRC_X64_EXE%" set "SRC_X64_EXE=%ROOT_APP%\src-tauri\target\release\bundle\nsis\SchMgt UniPort_%VERSION%_x64-setup.exe"

set "SRC_APK_1=%ROOT_APP%\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release-unsigned.apk"
set "SRC_APK_2=%ROOT_APP%\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release.apk"

set "DEST=%ROOT_APP%\..\web\public\downloads"
if not exist "%DEST%" mkdir "%DEST%"

echo Staging SchMgt UniPort v%VERSION% installers (preserving cbt-app v2.0.6)...
if exist "%SRC_X64_EXE%" (
    for %%F in ("%DEST%\schmgt-uniport-setup-x64-*.exe") do (
        if /I not "%%~nxF"=="schmgt-uniport-setup-x64-%VERSION%.exe" del /Q "%%~fF"
    )
    copy /Y "%SRC_X64_EXE%" "%DEST%\schmgt-uniport-setup-x64-%VERSION%.exe"
)
if exist "%SRC_X86_EXE%" (
    for %%F in ("%DEST%\schmgt-uniport-setup-x86-*.exe") do (
        if /I not "%%~nxF"=="schmgt-uniport-setup-x86-%VERSION%.exe" del /Q "%%~fF"
    )
    copy /Y "%SRC_X86_EXE%" "%DEST%\schmgt-uniport-setup-x86-%VERSION%.exe"
)
if exist "%SRC_APK_2%" (
    for %%F in ("%DEST%\schmgt-uniport-android-*.apk") do (
        if /I not "%%~nxF"=="schmgt-uniport-android-%VERSION%.apk" del /Q "%%~fF"
    )
    copy /Y "%SRC_APK_2%" "%DEST%\schmgt-uniport-android-%VERSION%.apk"
) else if exist "%SRC_APK_1%" (
    for %%F in ("%DEST%\schmgt-uniport-android-*.apk") do (
        if /I not "%%~nxF"=="schmgt-uniport-android-%VERSION%.apk" del /Q "%%~fF"
    )
    copy /Y "%SRC_APK_1%" "%DEST%\schmgt-uniport-android-%VERSION%.apk"
)

echo DONE. Run "npm --workspace=uniport-app run upload:blob" to publish installers to Vercel Blob.

