@echo off
set SRC_X64_EXE=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\SchMgtPortal CBT_1.3.0_x64-setup.exe
set SRC_X64_MSI=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\msi\SchMgtPortal CBT_1.3.0_x64_en-US.msi
set SRC_X86_EXE=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\i686-pc-windows-msvc\release\bundle\nsis\SchMgtPortal CBT_1.3.0_x86-setup.exe
set SRC_X86_MSI=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\i686-pc-windows-msvc\release\bundle\msi\SchMgtPortal CBT_1.3.0_x86_en-US.msi

:: Fallback paths if target was built without --target prefix
if not exist "%SRC_X64_EXE%" set SRC_X64_EXE=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\release\bundle\nsis\SchMgtPortal CBT_1.3.0_x64-setup.exe
if not exist "%SRC_X64_MSI%" set SRC_X64_MSI=C:\Users\sammy_coord\myportal\apps\cbt-app\src-tauri\target\release\bundle\msi\SchMgtPortal CBT_1.3.0_x64_en-US.msi

set DEST=C:\Users\sammy_coord\myportal\apps\web\public\downloads
if not exist "%DEST%" mkdir "%DEST%"

echo Copying 64-bit installers...
copy /Y "%SRC_X64_EXE%" "%DEST%\SchMgtPortal CBT_1.3.0_x64-setup.exe"
copy /Y "%SRC_X64_EXE%" "%DEST%\schmgtportal-cbt-setup-x64-1.3.0.exe"
copy /Y "%SRC_X64_MSI%" "%DEST%\SchMgtPortal CBT_1.3.0_x64_en-US.msi"
copy /Y "%SRC_X64_MSI%" "%DEST%\schmgtportal-cbt-setup-x64-1.3.0.msi"

echo Copying 32-bit installers...
copy /Y "%SRC_X86_EXE%" "%DEST%\SchMgtPortal CBT_1.3.0_x86-setup.exe"
copy /Y "%SRC_X86_EXE%" "%DEST%\schmgtportal-cbt-setup-x86-1.3.0.exe"
copy /Y "%SRC_X86_MSI%" "%DEST%\SchMgtPortal CBT_1.3.0_x86_en-US.msi"
copy /Y "%SRC_X86_MSI%" "%DEST%\schmgtportal-cbt-setup-x86-1.3.0.msi"

echo DONE
