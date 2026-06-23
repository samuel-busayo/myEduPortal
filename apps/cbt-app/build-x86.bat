@echo off
set PATH=%PATH%;C:\Users\sammy_coord\.cargo\bin
del /s /q src-tauri\*.db 2>nul
echo [BUILD] Starting x86 build...
..\..\node_modules\.bin\tauri.cmd build --target i686-pc-windows-msvc
echo [BUILD] x86 done. Exit code: %ERRORLEVEL%
