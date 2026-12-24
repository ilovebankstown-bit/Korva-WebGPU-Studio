@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  python start_pace.py
) else (
  py -3 start_pace.py
)
if errorlevel 1 pause
