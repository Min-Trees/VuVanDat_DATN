@echo off
title VDBUS - Gia lap xe 43C-189.24 di chuyen
cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0simulate-drive.ps1" -DurationSeconds 600 -KmPerHour 25
pause
