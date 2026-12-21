@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (python history.py) else (py -3 history.py)
pause
