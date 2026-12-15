# Inicio rapido en Windows

## Requisitos
- Windows 10/11.
- Python 3.10 o superior (recomendado Python 3.12).
- Node.js LTS compatible con Vite 8 (Node 20.19+ o 22.12+).
- Conexion a Internet durante la primera instalacion.

Si Python no se reconoce, reinstalalo y activa **Add Python to PATH**. Despues de instalar Node.js o Python, abre una terminal nueva.

## Uso
1. Extrae todo el ZIP en una carpeta normal (no lo ejecutes desde dentro del ZIP).
2. Ejecuta `INSTALAR.bat` una sola vez. Descarga e instala las dependencias y prepara la base de datos.
3. Ejecuta `INICIAR.bat`. Abrira el backend, el frontend y el navegador.
4. Accede a `http://localhost:3000`.

## Cuentas de demostracion
- Administrador: `admin@lab.edu` / `admin123`
- Estudiante: `estudiante@lab.edu` / `estudiante123`

Cambia las contrasenas antes de usar el sistema con datos reales.

## Direcciones
- Interfaz web: http://localhost:3000
- API: http://localhost:8000
- Documentacion interactiva de la API: http://localhost:8000/docs

## Solucion de problemas
- Si Windows dice que no reconoce `python`, instala Python y activa la opcion para agregarlo al PATH.
- Si no reconoce `npm` o `node`, instala Node.js LTS y vuelve a abrir la consola.
- Si la instalacion se interrumpe, vuelve a ejecutar `INSTALAR.bat`.
- Si el puerto 3000 u 8000 esta ocupado, cierra la otra aplicacion que lo utiliza.
- No cierres las ventanas de consola de backend/frontend mientras trabajas.
- La instalacion necesita Internet; el uso local posterior no necesita Internet salvo funciones que carguen recursos externos.


### Si el instalador falla
La version corregida mantiene la consola abierta y guarda los detalles en `instalacion.log`. Comparte ese archivo si necesitas ayuda para identificar el error.


## Animaciones y transiciones

La interfaz incluye transiciones suaves entre secciones, entradas discretas para tarjetas, efectos hover en paneles y botones, y animaciones de aparición para los modales. Se respeta la preferencia del sistema para reducir movimiento. No requiere instalar librerías adicionales.
