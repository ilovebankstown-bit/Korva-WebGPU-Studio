@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  python start_resident.py
) else (
  py -3 start_resident.py
)
if errorlevel 1 pause
