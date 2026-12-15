# Presta-Lab — Sistema de Préstamo de Equipo de Laboratorio

Plataforma web en la nube para la gestión de inventario, solicitudes, aprobaciones, devoluciones y auditoría de préstamos de equipo de laboratorio en la Facultad de Ingeniería Mochis (UAS).

**Equipo Noble** — Cómputo en la Nube · Grupo 501

## Arquitectura y stack tecnológico
- **Frontend:** React 19 + Vite 8 + Tailwind CSS 4 + Nginx (`frontend/`)
- **Backend:** Python 3.12 + FastAPI + SQLAlchemy + JWT (`backend/`)
- **Base de datos relacional:** Amazon RDS PostgreSQL 15 (`database/01_schema.sql`, con fallback SQLite en desarrollo local)
- **Base de datos no relacional:** Amazon DynamoDB (`ddb-prestalab-auditoria`)
- **Sin servidor:** AWS Lambda + EventBridge (`serverless/lambda_recordatorios/`)
- **Almacenamiento y secretos:** Amazon S3 (`s3-prestalab-evidencias-501`) + AWS Secrets Manager (`sm-prestalab-db-creds`) + KMS

## Ejecución local rápida (sin AWS)
1. Copie `.env.example` a `.env` (opcional; sin `.env` usa SQLite local automáticamente).
2. Ejecute `INSTALAR.bat` y después `INICIAR.bat` en Windows, o ejecute:
   ```bash
   pip install -r backend/requirements.txt
   python backend/seed.py
   uvicorn backend.main:app --reload --port 8000
   ```
   En otra terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Ejecución con Docker Compose (PostgreSQL 15 + Backend + Frontend)
```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API / Docs: `http://localhost:8000/docs`
- Healthcheck: `http://localhost:8000/api/health`

## Seguridad
- No se versionan archivos `.env`, contraseñas ni llaves `*.pem`.
- En producción sobre AWS, las credenciales de RDS y la llave JWT se cargan en tiempo de ejecución desde `AWS Secrets Manager` mediante roles IAM de mínimo privilegio.
