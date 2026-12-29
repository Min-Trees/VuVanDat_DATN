@echo off
title VDBUS - Run Quick (DB + Seed + Backend + Web Admin + Push)
cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-build.ps1" -Port 3010 %*
pause
