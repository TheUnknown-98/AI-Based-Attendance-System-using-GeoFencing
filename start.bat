@echo off
title Kalsekar Attendance System

echo.
echo  =========================================
echo   A.R. Kalsekar Attendance System
echo   Starting all services...
echo  =========================================
echo.

:: Start Backend
start "Kalsekar — Backend" cmd /k "cd /d "C:\Users\mhnas\Documents\Kalsekar Ai Attendance new" && venv\Scripts\activate && echo [Backend] Starting FastAPI... && uvicorn backend.main:app --host 0.0.0.0 --port 8000"

:: Wait for backend to boot
timeout /t 3 /nobreak > nul

:: Start Frontend
start "Kalsekar — Frontend" cmd /k "cd /d "C:\Users\mhnas\Documents\Kalsekar Ai Attendance new\frontend" && echo [Frontend] Starting Vite... && npm run dev"

:: Wait for frontend to boot
timeout /t 4 /nobreak > nul

:: Start Ngrok
start "Kalsekar — Ngrok" cmd /k "echo [Ngrok] Starting tunnel... && "C:\Users\mhnas\Downloads\ngrok.exe" start --all"

:: Wait for ngrok to boot
timeout /t 4 /nobreak > nul

:: Open dashboard in browser
echo  Opening dashboard...
start http://localhost:5173

echo.
echo  All services started!
echo  Dashboard: http://localhost:5173
echo  Close each window individually to stop services.
echo.
pause