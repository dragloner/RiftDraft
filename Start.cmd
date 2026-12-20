@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
 python run.py
) else (
 py -3 run.py
)
if errorlevel 1 (
 echo Requires Python 3.10 or newer. See README.md
 pause
)
