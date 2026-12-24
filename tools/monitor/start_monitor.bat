@echo off
chcp 65001 >nul
title 抖店监控 (doudian_monitor)
cd /d "%~dp0..\.."
echo 正在启动 doudian_monitor 常驻监控后端 (http://127.0.0.1:18765/) ...
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:18765/"
python tools\monitor\main.py
pause
