@echo off
set VERSION=2.0.5

set SRC_X64_EXE=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\SchMgtPortal CBT_%VERSION%_x64-setup.exe
set SRC_X64_MSI=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\msi\SchMgtPortal CBT_%VERSION%_x64_en-US.msi
set SRC_X86_EXE=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\i686-pc-windows-msvc\release\bundle\nsis\SchMgtPortal CBT_%VERSION%_x86-setup.exe
set SRC_X86_MSI=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\i686-pc-windows-msvc\release\bundle\msi\SchMgtPortal CBT_%VERSION%_x86_en-US.msi

:: Fallback paths if target was built without --target prefix
if not exist "%SRC_X64_EXE%" set SRC_X64_EXE=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\release\bundle\nsis\SchMgtPortal CBT_%VERSION%_x64-setup.exe
if not exist "%SRC_X64_MSI%" set SRC_X64_MSI=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\release\bundle\msi\SchMgtPortal CBT_%VERSION%_x64_en-US.msi

set SRC_APK_1=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release-unsigned.apk
set SRC_APK_2=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release.apk

set DEST=C:\Users\sammy_coord\myportal\apps\web\public\downloads
if not exist "%DEST%" mkdir "%DEST%"

echo Copying 64-bit installers...
if exist "%SRC_X64_EXE%" (
    copy /Y "%SRC_X64_EXE%" "%DEST%\SchMgtPortal CBT_%VERSION%_x64-setup.exe"
    copy /Y "%SRC_X64_EXE%" "%DEST%\schmgtportal-cbt-setup-x64-%VERSION%.exe"
)
if exist "%SRC_X64_MSI%" (
    copy /Y "%SRC_X64_MSI%" "%DEST%\SchMgtPortal CBT_%VERSION%_x64_en-US.msi"
    copy /Y "%SRC_X64_MSI%" "%DEST%\schmgtportal-cbt-setup-x64-%VERSION%.msi"
)

echo Copying 32-bit installers...
if exist "%SRC_X86_EXE%" (
    copy /Y "%SRC_X86_EXE%" "%DEST%\SchMgtPortal CBT_%VERSION%_x86-setup.exe"
    copy /Y "%SRC_X86_EXE%" "%DEST%\schmgtportal-cbt-setup-x86-%VERSION%.exe"
)
if exist "%SRC_X86_MSI%" (
    copy /Y "%SRC_X86_MSI%" "%DEST%\SchMgtPortal CBT_%VERSION%_x86_en-US.msi"
    copy /Y "%SRC_X86_MSI%" "%DEST%\schmgtportal-cbt-setup-x86-%VERSION%.msi"
)

echo Copying Android APK...
if exist "%SRC_APK_1%" (
    copy /Y "%SRC_APK_1%" "%DEST%\schmgtportal-cbt-android-%VERSION%.apk"
    copy /Y "%SRC_APK_1%" "%DEST%\schmgtportal-cbt-android.apk"
)
if exist "%SRC_APK_2%" (
    copy /Y "%SRC_APK_2%" "%DEST%\schmgtportal-cbt-android-%VERSION%.apk"
    copy /Y "%SRC_APK_2%" "%DEST%\schmgtportal-cbt-android.apk"
)

echo DONE
