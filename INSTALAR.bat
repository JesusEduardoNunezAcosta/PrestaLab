@echo off
setlocal
title Instalador - Sistema de Prestamo de Equipo
cd /d "%~dp0"
echo.
echo ================================================
echo  INSTALADOR - SISTEMA DE PRESTAMO DE LABORATORIO
echo ================================================
echo.

where python >nul 2>nul
if errorlevel 1 (
  echo [ERROR] No se encontro Python.
  echo Instala Python 3.12 o superior desde https://www.python.org/downloads/
  echo Durante la instalacion marca "Add Python to PATH".
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] No se encontro Node.js.
  echo Instala una version LTS compatible desde https://nodejs.org/
  echo Despues vuelve a ejecutar INSTALAR.bat.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] No se encontro npm. Reinstala Node.js LTS.
  pause
  exit /b 1
)

echo [1/5] Comprobando versiones...
python --version
node --version
npm --version

echo.
echo [2/5] Creando entorno virtual de Python...
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv
  if errorlevel 1 goto error
)

echo.
echo [3/5] Actualizando pip...
".venv\Scripts\python.exe" -m pip install --upgrade pip
if errorlevel 1 goto error

echo.
echo [4/5] Instalando dependencias del backend...
".venv\Scripts\python.exe" -m pip install -r backend\requirements.txt
if errorlevel 1 goto error

echo.
echo [5/5] Instalando dependencias del frontend...
cd /d "%~dp0frontend"
call npm install
if errorlevel 1 goto error

cd /d "%~dp0"
echo.
echo Inicializando la base de datos y los datos de demostracion...
".venv\Scripts\python.exe" -m backend.seed
if errorlevel 1 goto error

echo.
echo ================================================
echo Instalacion terminada correctamente.
echo Ahora ejecuta INICIAR.bat
echo ================================================
pause
exit /b 0

:error
echo.
echo [ERROR] La instalacion no pudo completarse.
echo Revisa el mensaje anterior, tu conexion a Internet y vuelve a intentarlo.
pause
exit /b 1
