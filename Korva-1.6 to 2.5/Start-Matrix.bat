@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  python start_matrix.py
) else (
  py -3 start_matrix.py
)
if errorlevel 1 pause
