@echo off
set PATH=%PATH%;C:\Users\sammy_coord\.cargo\bin
del /s /q src-tauri\*.db 2>nul
echo [BUILD] Starting x64 build...
..\..\node_modules\.bin\tauri.cmd build
echo [BUILD] x64 done. Exit code: %ERRORLEVEL%
