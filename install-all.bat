@echo off
echo Installing dependencies for all services...
echo.

echo [1/4] Installing API Gateway dependencies...
cd api-gateway && npm install
cd ..

echo.
echo [2/4] Installing Auth Service dependencies...
cd auth-service && npm install
cd ..

echo.
echo [3/4] Installing Parking Service dependencies...
cd parking-service && npm install
cd ..

echo.
echo [4/4] Installing Frontend dependencies...
cd frontend && npm install
cd ..

echo.
echo All dependencies installed successfully!
echo.
echo NEXT STEPS:
echo 1. Create a PostgreSQL database named: parking_db
echo 2. Update the .env files in auth-service and parking-service with your DB password
echo 3. Run start-all.bat to launch all backend services
echo 4. In a separate terminal: cd frontend ^&^& npm start
echo.
pause
