@echo off
set SRC_X64_EXE=C:\Users\user\myportal\apps\cbt-app\src-tauri\target\release\bundle\nsis\SchMgtPortal CBT_1.2.7_x64-setup.exe
set SRC_X64_MSI=C:\Users\user\myportal\apps\cbt-app\src-tauri\target\release\bundle\msi\SchMgtPortal CBT_1.2.7_x64_en-US.msi
set SRC_X86_EXE=C:\Users\user\myportal\apps\cbt-app\src-tauri\target\i686-pc-windows-msvc\release\bundle\nsis\SchMgtPortal CBT_1.2.7_x86-setup.exe
set SRC_X86_MSI=C:\Users\user\myportal\apps\cbt-app\src-tauri\target\i686-pc-windows-msvc\release\bundle\msi\SchMgtPortal CBT_1.2.7_x86_en-US.msi

set DEST1=C:\Users\user\myportal\apps\web\public\downloads
set DEST2=C:\Users\sammy_coord\myportal\apps\web\public\downloads

echo Copying to %DEST1%...
copy /Y "%SRC_X64_EXE%" "%DEST1%\SchMgtPortal CBT_1.2.7_x64-setup.exe"
copy /Y "%SRC_X64_EXE%" "%DEST1%\schmgtportal-cbt-setup-x64-1.2.7.exe"
copy /Y "%SRC_X64_MSI%" "%DEST1%\SchMgtPortal CBT_1.2.7_x64_en-US.msi"
copy /Y "%SRC_X64_MSI%" "%DEST1%\schmgtportal-cbt-setup-x64-1.2.7.msi"

copy /Y "%SRC_X86_EXE%" "%DEST1%\SchMgtPortal CBT_1.2.7_x86-setup.exe"
copy /Y "%SRC_X86_EXE%" "%DEST1%\schmgtportal-cbt-setup-x86-1.2.7.exe"
copy /Y "%SRC_X86_MSI%" "%DEST1%\SchMgtPortal CBT_1.2.7_x86_en-US.msi"
copy /Y "%SRC_X86_MSI%" "%DEST1%\schmgtportal-cbt-setup-x86-1.2.7.msi"

echo Copying to %DEST2%...
copy /Y "%SRC_X64_EXE%" "%DEST2%\SchMgtPortal CBT_1.2.7_x64-setup.exe"
copy /Y "%SRC_X64_EXE%" "%DEST2%\schmgtportal-cbt-setup-x64-1.2.7.exe"
copy /Y "%SRC_X64_MSI%" "%DEST2%\SchMgtPortal CBT_1.2.7_x64_en-US.msi"
copy /Y "%SRC_X64_MSI%" "%DEST2%\schmgtportal-cbt-setup-x64-1.2.7.msi"

copy /Y "%SRC_X86_EXE%" "%DEST2%\SchMgtPortal CBT_1.2.7_x86-setup.exe"
copy /Y "%SRC_X86_EXE%" "%DEST2%\schmgtportal-cbt-setup-x86-1.2.7.exe"
copy /Y "%SRC_X86_MSI%" "%DEST2%\SchMgtPortal CBT_1.2.7_x86_en-US.msi"
copy /Y "%SRC_X86_MSI%" "%DEST2%\schmgtportal-cbt-setup-x86-1.2.7.msi"

echo DONE
