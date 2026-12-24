@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  python run64.py
) else (
  py -3 run64.py
)
if errorlevel 1 pause
