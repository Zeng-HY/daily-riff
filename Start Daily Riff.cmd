@echo off
title Daily Riff
cd /d "%~dp0"
python serve.py
if errorlevel 1 pause
