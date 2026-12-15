@echo off
setlocal
title Iniciar Sistema de Prestamo de Equipo
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo No se encontro el entorno de Python. Ejecutando instalador...
  call "%~dp0INSTALAR.bat"
  if errorlevel 1 exit /b 1
)
if not exist "frontend\node_modules" (
  echo No se encontraron las dependencias del frontend. Ejecutando instalador...
  call "%~dp0INSTALAR.bat"
  if errorlevel 1 exit /b 1
)

echo.
echo Iniciando backend y frontend...
start "Backend - Prestamo de Laboratorio" cmd /k "cd /d ""%~dp0"" && "".venv\Scripts\python.exe"" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"
timeout /t 3 /nobreak >nul
start "Frontend - Prestamo de Laboratorio" cmd /k "cd /d ""%~dp0frontend"" && npm run dev -- --host 127.0.0.1"
timeout /t 3 /nobreak >nul
start "" "http://localhost:3000"

echo.
echo Sistema iniciado.
echo Interfaz: http://localhost:3000
echo API:      http://localhost:8000
echo Documentacion API: http://localhost:8000/docs
echo.
echo No cierres las ventanas del backend ni del frontend mientras uses el sistema.
echo Para detenerlo, cierra esas dos ventanas.
pause
