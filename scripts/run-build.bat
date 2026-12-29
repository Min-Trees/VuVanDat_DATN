@echo off
title VDBUS - Run Build (Web Admin)
cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-build.ps1" -Port 3010
pause
