@echo off
setlocal EnableExtensions
if /i not "%~1"=="__run" (
  start "Instalador - Sistema de Prestamo de Laboratorio" cmd /k ""%~f0" __run"
  exit /b
)
cd /d "%~dp0"
title Instalador - Sistema de Prestamo de Laboratorio
set "LOG=%~dp0instalacion.log"
if exist "%ProgramFiles%\nodejs\npm.cmd" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%ProgramFiles(x86)%\nodejs\npm.cmd" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
if exist "%LocalAppData%\Programs\nodejs\npm.cmd" set "PATH=%LocalAppData%\Programs\nodejs;%PATH%"
if exist "%AppData%\npm\npm.cmd" set "PATH=%AppData%\npm;%PATH%"
echo ================================================
echo INSTALADOR - SISTEMA DE PRESTAMO DE LABORATORIO
echo ================================================
echo.
echo Registro de instalacion: "%LOG%"
echo Inicio: %date% %time% > "%LOG%"
where python >> "%LOG%" 2>&1
if errorlevel 1 (
  echo [ERROR] No se encontro Python en PATH.
  echo Instala Python 3.12 desde https://www.python.org/downloads/ y marca Add Python to PATH.
  echo No se encontro Python en PATH. >> "%LOG%"
  goto error
)
where node >> "%LOG%" 2>&1
if errorlevel 1 (
  echo [ERROR] No se encontro Node.js en PATH.
  echo Instala Node.js LTS desde https://nodejs.org/ y vuelve a abrir este instalador.
  echo No se encontro Node.js en PATH. >> "%LOG%"
  goto error
)
where npm >> "%LOG%" 2>&1
if errorlevel 1 (
  echo [ERROR] No se encontro npm. Reinstala Node.js LTS.
  echo No se encontro npm. >> "%LOG%"
  goto error
)
echo [1/5] Comprobando versiones...
python --version
python --version >> "%LOG%" 2>&1
node --version
node --version >> "%LOG%" 2>&1
call npm --version
call npm --version >> "%LOG%" 2>&1
if not exist ".venv\Scripts\python.exe" (
  echo.
  echo [2/5] Creando entorno virtual de Python...
  python -m venv .venv >> "%LOG%" 2>&1
  if errorlevel 1 goto error
) else echo [2/5] Entorno virtual ya existe.
echo.
echo [3/5] Actualizando pip...
".venv\Scripts\python.exe" -m pip install --upgrade pip >> "%LOG%" 2>&1
if errorlevel 1 goto error
echo.
echo [4/5] Instalando dependencias del backend...
".venv\Scripts\python.exe" -m pip install -r backend\requirements.txt >> "%LOG%" 2>&1
if errorlevel 1 goto error
echo.
echo [5/5] Instalando dependencias del frontend...
cd /d "%~dp0frontend"
call npm install >> "%LOG%" 2>&1
if errorlevel 1 goto error
cd /d "%~dp0"
echo.
if not exist ".env" (
  echo Generando archivo .env local con clave JWT aleatoria segura...
  ".venv\Scripts\python.exe" -c "import secrets; open('.env', 'w', encoding='utf-8').write(f'JWT_SECRET_KEY={secrets.token_urlsafe(48)}\nAPP_ENV=development\nCORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000\nDEMO_MODE=true\nENABLE_DOCS=true\n')" >> "%LOG%" 2>&1
  if errorlevel 1 goto error
) else (
  echo Archivo .env existente detectado. Se conservara sin cambios.
)
if not exist "frontend\.env" (
  echo VITE_ENABLE_DEMO=true> "frontend\.env"
)
echo.
echo Inicializando base de datos y datos de demostracion...
".venv\Scripts\python.exe" -m backend.seed >> "%LOG%" 2>&1
if errorlevel 1 goto error
echo.
echo ================================================
echo INSTALACION TERMINADA CORRECTAMENTE.
echo Ahora ejecuta INICIAR.bat
echo Registro guardado en: %LOG%
echo ================================================
echo.
echo Esta ventana permanecera abierta. Presiona una tecla para cerrarla.
pause >nul
exit /b 0
:error
echo.
echo [ERROR] La instalacion no pudo completarse.
echo Consulta el archivo instalacion.log para ver el detalle.
echo Comprueba la conexion a Internet y que Python y Node.js esten instalados.
echo.
echo La ventana permanecera abierta para que puedas leer este mensaje.
pause
exit /b 1
