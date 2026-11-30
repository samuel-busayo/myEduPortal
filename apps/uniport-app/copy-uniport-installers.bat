@echo off
set VERSION=0.0.1

set SRC_X64_EXE=C:\Users\sammy_coord\myportal\apps\uniport-app\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\SchMgt UniPort_%VERSION%_x64-setup.exe
set SRC_X86_EXE=C:\Users\sammy_coord\myportal\apps\uniport-app\src-tauri\target\i686-pc-windows-msvc\release\bundle\nsis\SchMgt UniPort_%VERSION%_x86-setup.exe

if not exist "%SRC_X64_EXE%" set SRC_X64_EXE=C:\Users\sammy_coord\myportal\apps\uniport-app\src-tauri\target\release\bundle\nsis\SchMgt UniPort_%VERSION%_x64-setup.exe

set SRC_APK_1=C:\Users\sammy_coord\myportal\apps\uniport-app\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release-unsigned.apk
set SRC_APK_2=C:\Users\sammy_coord\myportal\apps\uniport-app\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release.apk

set DEST=C:\Users\sammy_coord\myportal\apps\web\public\downloads
if not exist "%DEST%" mkdir "%DEST%"

echo Copying SchMgt UniPort installers (preserving cbt-app v2.0.6)...
if exist "%SRC_X64_EXE%" (
    copy /Y "%SRC_X64_EXE%" "%DEST%\schmgt-uniport-setup-x64-%VERSION%.exe"
)
if exist "%SRC_X86_EXE%" (
    copy /Y "%SRC_X86_EXE%" "%DEST%\schmgt-uniport-setup-x86-%VERSION%.exe"
)
if exist "%SRC_APK_1%" (
    copy /Y "%SRC_APK_1%" "%DEST%\schmgt-uniport-android-%VERSION%.apk"
)
if exist "%SRC_APK_2%" (
    copy /Y "%SRC_APK_2%" "%DEST%\schmgt-uniport-android-%VERSION%.apk"
)

echo DONE

