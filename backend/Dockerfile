# Etapa 1: Construcción del Frontend (React 19 + Vite 8 + Tailwind CSS 4)
FROM public.ecr.aws/docker/library/node:22-alpine AS frontend-builder

WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Etapa 2: Backend Python 3.12 + FastAPI sirviendo API (/api/*) y Frontend SPA (/*)
FROM public.ecr.aws/docker/library/python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend
COPY --from=frontend-builder /frontend/dist ./frontend/dist

RUN mkdir -p /app/backend/uploads

ENV FRONTEND_DIST_DIR=/app/frontend/dist
ENV PORT=8000

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD sh -c "curl -f http://localhost:${PORT:-8000}/api/health || exit 1"

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
