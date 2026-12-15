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

if exist "%ProgramFiles%\nodejs\npm.cmd" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%ProgramFiles(x86)%\nodejs\npm.cmd" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
if exist "%LocalAppData%\Programs\nodejs\npm.cmd" set "PATH=%LocalAppData%\Programs\nodejs;%PATH%"
if exist "%AppData%\npm\npm.cmd" set "PATH=%AppData%\npm;%PATH%"

where npm >nul 2>&1
if errorlevel 1 (
  echo.
  echo [ERROR] No se encontro Node.js / npm en el sistema.
  echo Instala Node.js LTS desde https://nodejs.org/ y vuelve a intentarlo.
  pause
  exit /b 1
)

if not exist ".env" (
  echo Generando archivo .env local con clave JWT aleatoria segura...
  ".venv\Scripts\python.exe" -c "import secrets; open('.env', 'w', encoding='utf-8').write(f'JWT_SECRET_KEY={secrets.token_urlsafe(48)}\nAPP_ENV=development\nCORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000\nDEMO_MODE=true\nENABLE_DOCS=true\n')"
)
if not exist "frontend\.env" (
  echo VITE_ENABLE_DEMO=true> "frontend\.env"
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
