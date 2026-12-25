@echo off
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
if not exist node_modules call npm install
if not exist dist call npm run build
call npx vite preview --port 4173 --open
