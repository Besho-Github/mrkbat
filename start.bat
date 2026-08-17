@echo off
title Fleet Management System Launcher
echo ===================================================
echo        Starting Fleet Management System
echo ===================================================
echo.

echo [1/2] Starting Backend API Server in a new window...
start "Fleet Management - Backend Server" cmd /k "cd backend && npm run start"

echo.
echo [2/2] Starting Frontend Dev Server in a new window...
start "Fleet Management - Frontend Server" cmd /k "npm run dev"

echo.
echo ===================================================
echo System started successfully!
echo.
echo Backend API is running on: http://localhost:3000
echo Frontend Client is running on: http://localhost:5173
echo ===================================================
echo.
echo Press any key to exit this launcher window (servers will continue running)...
pause > nul
