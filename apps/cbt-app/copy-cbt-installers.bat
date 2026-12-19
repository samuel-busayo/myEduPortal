@echo off
setlocal enabledelayedexpansion
set "VERSION=2.0.7"
for /f "delims=" %%v in ('node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).version)" "%~dp0package.json" 2^>nul') do set "VERSION=%%v"

set "ROOT_APP=%~dp0"
if "%ROOT_APP:~-1%"=="\" set "ROOT_APP=%ROOT_APP:~0,-1%"

set "SRC_X64_EXE=%ROOT_APP%\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\SchMgtPortal CBT_%VERSION%_x64-setup.exe"
set "SRC_X64_MSI=%ROOT_APP%\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\msi\SchMgtPortal CBT_%VERSION%_x64_en-US.msi"
set "SRC_X86_EXE=%ROOT_APP%\src-tauri\target\i686-pc-windows-msvc\release\bundle\nsis\SchMgtPortal CBT_%VERSION%_x86-setup.exe"
set "SRC_X86_MSI=%ROOT_APP%\src-tauri\target\i686-pc-windows-msvc\release\bundle\msi\SchMgtPortal CBT_%VERSION%_x86_en-US.msi"

:: Fallback paths if target was built without --target prefix
if not exist "%SRC_X64_EXE%" set "SRC_X64_EXE=%ROOT_APP%\src-tauri\target\release\bundle\nsis\SchMgtPortal CBT_%VERSION%_x64-setup.exe"
if not exist "%SRC_X64_MSI%" set "SRC_X64_MSI=%ROOT_APP%\src-tauri\target\release\bundle\msi\SchMgtPortal CBT_%VERSION%_x64_en-US.msi"

set "SRC_APK_1=%ROOT_APP%\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release-unsigned.apk"
set "SRC_APK_2=%ROOT_APP%\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release.apk"

set "DEST=%ROOT_APP%\..\web\public\downloads"
if not exist "%DEST%" mkdir "%DEST%"

echo Pruning old SchMgtPortal CBT release installers from downloads...
for %%F in ("%DEST%\SchMgtPortal CBT_*" "%DEST%\schmgtportal-cbt-setup-*.exe" "%DEST%\schmgtportal-cbt-setup-*.msi" "%DEST%\schmgtportal-cbt-android-*.apk") do (
    del /Q "%%~fF" 2>nul
)

echo Copying 64-bit installers (v%VERSION%)...
if exist "%SRC_X64_EXE%" (
    copy /Y "%SRC_X64_EXE%" "%DEST%\SchMgtPortal CBT_%VERSION%_x64-setup.exe"
    copy /Y "%SRC_X64_EXE%" "%DEST%\schmgtportal-cbt-setup-x64-%VERSION%.exe"
)
if exist "%SRC_X64_MSI%" (
    copy /Y "%SRC_X64_MSI%" "%DEST%\SchMgtPortal CBT_%VERSION%_x64_en-US.msi"
    copy /Y "%SRC_X64_MSI%" "%DEST%\schmgtportal-cbt-setup-x64-%VERSION%.msi"
)

echo Copying 32-bit installers (v%VERSION%)...
if exist "%SRC_X86_EXE%" (
    copy /Y "%SRC_X86_EXE%" "%DEST%\SchMgtPortal CBT_%VERSION%_x86-setup.exe"
    copy /Y "%SRC_X86_EXE%" "%DEST%\schmgtportal-cbt-setup-x86-%VERSION%.exe"
)
if exist "%SRC_X86_MSI%" (
    copy /Y "%SRC_X86_MSI%" "%DEST%\SchMgtPortal CBT_%VERSION%_x86_en-US.msi"
    copy /Y "%SRC_X86_MSI%" "%DEST%\schmgtportal-cbt-setup-x86-%VERSION%.msi"
)

echo Copying Android APK (v%VERSION%)...
if exist "%SRC_APK_2%" (
    copy /Y "%SRC_APK_2%" "%DEST%\schmgtportal-cbt-android-%VERSION%.apk"
    copy /Y "%SRC_APK_2%" "%DEST%\schmgtportal-cbt-android.apk"
) else if exist "%SRC_APK_1%" (
    copy /Y "%SRC_APK_1%" "%DEST%\schmgtportal-cbt-android-%VERSION%.apk"
    copy /Y "%SRC_APK_1%" "%DEST%\schmgtportal-cbt-android.apk"
)

echo DONE
