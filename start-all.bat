@echo off
echo Starting Parking Management System...
echo.

echo [1/3] Starting API Gateway (Port 5000)...
start "API Gateway" cmd /k "cd api-gateway && npm run dev"

timeout /t 2 /nobreak >nul

echo [2/3] Starting Auth Service (Port 5001)...
start "Auth Service" cmd /k "cd auth-service && npm run dev"

timeout /t 2 /nobreak >nul

echo [3/3] Starting Parking Service (Port 5002)...
start "Parking Service" cmd /k "cd parking-service && npm run dev"

timeout /t 3 /nobreak >nul

echo.
echo All backend services started!
echo.
echo API Gateway:      http://localhost:5000
echo Auth Service:     http://localhost:5001  (Swagger: /api-docs)
echo Parking Service:  http://localhost:5002  (Swagger: /api-docs)
echo.
echo To start the React frontend, open a new terminal and run:
echo   cd frontend ^&^& npm start
echo.
pause
