@echo off
cd /d "%~dp0"
python serve_local.py
if errorlevel 1 pause
