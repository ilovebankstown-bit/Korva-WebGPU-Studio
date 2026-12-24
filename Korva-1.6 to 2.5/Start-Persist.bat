@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  python start_persist.py
) else (
  py -3 start_persist.py
)
if errorlevel 1 pause
