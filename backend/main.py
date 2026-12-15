import asyncio
import io
import os
import re
import secrets
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import List, Optional
from dotenv import load_dotenv
from fastapi import (
    BackgroundTasks,
    Depends,
    FastAPI,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, UnidentifiedImageError
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import case, func, or_, text
from sqlalchemy.orm import Session

# Load .env before importing auth so JWT_SECRET_KEY is present
_ROOT_ENV = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
load_dotenv(_ROOT_ENV)
load_dotenv()

from . import auth, database, models, schemas
from .realtime import PUBLIC_STUDENT_EVENT_TYPES, realtime_manager

APP_ENV = os.environ.get("APP_ENV", "development").strip().lower()
ENABLE_DOCS = os.environ.get("ENABLE_DOCS", "false").strip().lower() == "true"
EXPOSE_DOCS = APP_ENV != "production" or ENABLE_DOCS

_RAW_CORS_ORIGINS = os.environ.get(
    "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
)
CORS_ORIGINS: List[str] = [
    origin.strip().rstrip("/")
    for origin in _RAW_CORS_ORIGINS.split(",")
    if origin.strip()
]
_RENDER_EXTERNAL_URL = os.environ.get("RENDER_EXTERNAL_URL", "").strip().rstrip("/")
if _RENDER_EXTERNAL_URL and _RENDER_EXTERNAL_URL not in CORS_ORIGINS:
    CORS_ORIGINS.append(_RENDER_EXTERNAL_URL)

ALLOWED_UPLOAD_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
FORMAT_TO_EXTENSION = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
UPLOAD_CHUNK_SIZE = 64 * 1024  # 64 KB


def _parse_default_qr_minutes() -> int:
    raw = os.environ.get("QR_EXPIRE_MINUTES", "15").strip()
    try:
        val = int(raw)
    except ValueError:
        val = 15
    return max(1, min(240, val))


DEFAULT_QR_EXPIRE_MINUTES = _parse_default_qr_minutes()
MAX_ACTIVE_QR_PER_STUDENT = 3
PICKUP_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
QR_PAYLOAD_PREFIX = "PRESTALAB:"
PICKUP_CODE_COMPACT_RE = re.compile(r"^PR(\d{4,})([2-9A-HJ-NP-Z]{4})$")


def is_demo_mode() -> bool:
    return os.environ.get("DEMO_MODE", "false").strip().lower() == "true"


def get_client_ip(request: Request) -> str:
    """Extracts client IP behind AWS ALB / reverse proxies with safe fallback."""
    forwarded_for = request.headers.get("x-forwarded-for", "")
    if forwarded_for:
        first_ip = forwarded_for.split(",")[0].strip()
        if first_ip:
            return first_ip
    return get_remote_address(request)


def _has_valid_image_magic_bytes(data: bytes) -> bool:
    if len(data) < 12:
        return False
    is_jpeg = data.startswith(b"\xff\xd8\xff")
    is_png = data.startswith(b"\x89PNG\r\n\x1a\n")
    is_webp = data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return is_jpeg or is_png or is_webp


def _is_allowed_ws_origin(websocket: WebSocket) -> bool:
    origin = (websocket.headers.get("origin") or "").strip().rstrip("/")
    if not origin:
        # Non-browser clients (e.g. CLI/tests) do not send Origin; JWT still enforces auth.
        return True

    allowed = set(CORS_ORIGINS)
    host = (websocket.headers.get("host") or "").strip()
    if host:
        allowed.add(f"http://{host}")
        allowed.add(f"https://{host}")
    fwd_host = (websocket.headers.get("x-forwarded-host") or "").split(",")[0].strip()
    if fwd_host:
        allowed.add(f"http://{fwd_host}")
        allowed.add(f"https://{fwd_host}")
    return origin in allowed


def ensure_schema_migrations(engine) -> None:
    """Safely adds new columns to existing SQLite or PostgreSQL tables without data loss."""
    dialect = engine.dialect.name
    if dialect == "sqlite":
        migrations = {
            "users": {
                "suspension_reason": "ALTER TABLE users ADD COLUMN suspension_reason TEXT",
                "career_id": "ALTER TABLE users ADD COLUMN career_id INTEGER",
            },
            "equipment": {
                "career_id": "ALTER TABLE equipment ADD COLUMN career_id INTEGER",
            },
            "loans": {
                "pickup_code": "ALTER TABLE loans ADD COLUMN pickup_code VARCHAR",
                "qr_expires_at": "ALTER TABLE loans ADD COLUMN qr_expires_at DATETIME",
                "stock_reserved": "ALTER TABLE loans ADD COLUMN stock_reserved INTEGER DEFAULT 0",
                "pickup_verified_at": "ALTER TABLE loans ADD COLUMN pickup_verified_at DATETIME",
                "checkout_photo_url": "ALTER TABLE loans ADD COLUMN checkout_photo_url VARCHAR",
                "checkout_notes": "ALTER TABLE loans ADD COLUMN checkout_notes TEXT",
            },
            "activity_logs": {
                "target_user_id": "ALTER TABLE activity_logs ADD COLUMN target_user_id INTEGER",
                "career_id": "ALTER TABLE activity_logs ADD COLUMN career_id INTEGER",
            },
        }
        with engine.begin() as conn:
            for table_name, columns in migrations.items():
                existing = {
                    row[1]
                    for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
                }
                for col_name, alter_sql in columns.items():
                    if col_name not in existing:
                        conn.execute(text(alter_sql))
            conn.execute(text("UPDATE loans SET stock_reserved = 0 WHERE stock_reserved IS NULL"))
            conn.execute(
                text("CREATE UNIQUE INDEX IF NOT EXISTS ix_loans_pickup_code ON loans (pickup_code)")
            )
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_career_id ON users (career_id)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_equipment_career_id ON equipment (career_id)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_activity_logs_career_id ON activity_logs (career_id)"))
    elif dialect == "postgresql":
        pg_statements = [
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_reason TEXT",
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS career_id INTEGER",
            "ALTER TABLE equipment ADD COLUMN IF NOT EXISTS career_id INTEGER",
            "ALTER TABLE loans ADD COLUMN IF NOT EXISTS pickup_code VARCHAR",
            "ALTER TABLE loans ADD COLUMN IF NOT EXISTS qr_expires_at TIMESTAMP",
            "ALTER TABLE loans ADD COLUMN IF NOT EXISTS stock_reserved INTEGER DEFAULT 0",
            "ALTER TABLE loans ADD COLUMN IF NOT EXISTS pickup_verified_at TIMESTAMP",
            "ALTER TABLE loans ADD COLUMN IF NOT EXISTS checkout_photo_url VARCHAR",
            "ALTER TABLE loans ADD COLUMN IF NOT EXISTS checkout_notes TEXT",
            "ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS target_user_id INTEGER",
            "ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS career_id INTEGER",
            "UPDATE loans SET stock_reserved = 0 WHERE stock_reserved IS NULL",
            "CREATE UNIQUE INDEX IF NOT EXISTS ix_loans_pickup_code ON loans (pickup_code)",
            "CREATE INDEX IF NOT EXISTS ix_users_career_id ON users (career_id)",
            "CREATE INDEX IF NOT EXISTS ix_equipment_career_id ON equipment (career_id)",
            "CREATE INDEX IF NOT EXISTS ix_activity_logs_career_id ON activity_logs (career_id)",
        ]
        with engine.begin() as conn:
            for stmt in pg_statements:
                conn.execute(text(stmt))


def _qr_setting_key(career_id: Optional[int]) -> str:
    return f"qr_expire_minutes:{career_id}" if career_id is not None else "qr_expire_minutes"


def get_qr_expire_minutes(db: Session, career_id: Optional[int] = None) -> int:
    keys_to_try = [_qr_setting_key(career_id)]
    if career_id is not None:
        keys_to_try.append("qr_expire_minutes")
    for key in keys_to_try:
        setting = (
            db.query(models.SystemSetting)
            .filter(models.SystemSetting.key == key)
            .first()
        )
        if setting and setting.value:
            try:
                val = int(setting.value)
                return max(1, min(240, val))
            except ValueError:
                pass
    return DEFAULT_QR_EXPIRE_MINUTES


def generate_pickup_code(loan_id: int) -> str:
    suffix = "".join(secrets.choice(PICKUP_CODE_ALPHABET) for _ in range(4))
    return f"PR-{loan_id:04d}-{suffix}"


def normalize_pickup_code(raw: str) -> str:
    cleaned = (raw or "").strip().upper()
    if cleaned.startswith(QR_PAYLOAD_PREFIX):
        cleaned = cleaned[len(QR_PAYLOAD_PREFIX):].strip()
    compact = re.sub(r"[\s\-_]+", "", cleaned)
    match = PICKUP_CODE_COMPACT_RE.match(compact)
    if match:
        return f"PR-{match.group(1)}-{match.group(2)}"
    return cleaned


def _restore_equipment_stock(
    db: Session,
    equipment_id: int,
    quantity: int,
) -> Optional[models.Equipment]:
    db.query(models.Equipment).filter(models.Equipment.id == equipment_id).update(
        {
            models.Equipment.available_quantity: case(
                (
                    models.Equipment.available_quantity + quantity > models.Equipment.total_quantity,
                    models.Equipment.total_quantity,
                ),
                else_=models.Equipment.available_quantity + quantity,
            )
        },
        synchronize_session="fetch",
    )
    db.flush()
    eq = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if eq and eq.status == models.EquipmentStatus.OUT_OF_STOCK.value and eq.available_quantity > 0:
        eq.status = models.EquipmentStatus.AVAILABLE.value
    return eq


def expire_overdue_reservations(db: Session) -> List[tuple]:
    """Marks overdue QR reservations as EXPIRED, releases stock, and returns WS broadcast pairs."""
    now_utc = datetime.utcnow()
    overdue_loans = (
        db.query(models.Loan)
        .filter(
            models.Loan.status == models.LoanStatus.PENDING.value,
            models.Loan.qr_expires_at.isnot(None),
            models.Loan.qr_expires_at <= now_utc,
        )
        .all()
    )
    if not overdue_loans:
        return []

    events_to_broadcast: List[tuple] = []
    for loan in overdue_loans:
        default_note = (
            loan.admin_notes
            or "Reserva QR expirada automáticamente al agotarse el tiempo límite de recolección."
        )
        was_reserved = loan.stock_reserved == 1
        eq_name = loan.equipment.name if loan.equipment else f"Equipo #{loan.equipment_id}"
        student_name = loan.student.full_name if loan.student else "Estudiante"
        loan_id = loan.id
        equipment_id = loan.equipment_id
        student_id = loan.student_id
        quantity = loan.quantity
        career_id = (
            loan.equipment.career_id
            if loan.equipment
            else (loan.student.career_id if loan.student else None)
        )

        updated = (
            db.query(models.Loan)
            .filter(
                models.Loan.id == loan_id,
                models.Loan.status == models.LoanStatus.PENDING.value,
            )
            .update(
                {
                    models.Loan.status: models.LoanStatus.EXPIRED.value,
                    models.Loan.stock_reserved: 0,
                    models.Loan.admin_notes: default_note,
                },
                synchronize_session="fetch",
            )
        )
        if updated != 1:
            continue

        if was_reserved:
            _restore_equipment_stock(db, equipment_id, quantity)

        folio = f"PR-{loan_id:04d}"
        entry = models.ActivityLog(
            timestamp=datetime.utcnow(),
            event_type="loan_expired",
            title=f"Reserva QR expirada · {folio}",
            detail=f"{eq_name} ({quantity} u.) · {student_name} — stock liberado",
            actor_name="Sistema",
            actor_role="system",
            loan_id=loan_id,
            equipment_id=equipment_id,
            target_user_id=student_id,
            career_id=career_id,
        )
        db.add(entry)
        db.flush()
        db.refresh(entry)
        event_payload = {
            "id": entry.id,
            "timestamp": f"{entry.timestamp.isoformat()}Z",
            "event_type": entry.event_type,
            "title": entry.title,
            "detail": entry.detail,
            "actor_name": entry.actor_name,
            "actor_role": entry.actor_role,
            "loan_id": entry.loan_id,
            "equipment_id": entry.equipment_id,
            "career_id": entry.career_id,
        }
        events_to_broadcast.append((event_payload, student_id, career_id))

    if events_to_broadcast:
        db.commit()
    return events_to_broadcast


def _schedule_broadcasts(background_tasks: BackgroundTasks, events: List[tuple]) -> None:
    for payload, target_user_id, career_id in events:
        background_tasks.add_task(
            realtime_manager.broadcast_event,
            payload,
            target_user_id,
            career_id,
        )


async def _expiration_sweeper_loop() -> None:
    while True:
        await asyncio.sleep(15)
        db = database.SessionLocal()
        try:
            expired_events = expire_overdue_reservations(db)
        except Exception:
            db.rollback()
            expired_events = []
        finally:
            db.close()

        for payload, target_user_id, career_id in expired_events:
            await realtime_manager.broadcast_event(payload, target_user_id, career_id)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    auto_seed = os.environ.get("AUTO_SEED", "true").strip().lower() == "true"
    db = database.SessionLocal()
    try:
        misassigned_legacy = (
            db.query(models.Equipment)
            .join(models.Career, models.Equipment.career_id == models.Career.id)
            .filter(
                models.Equipment.serial_number == "TEK-2024-8839",
                models.Career.slug == "software",
            )
            .first()
            is not None
        )
        legacy_admin_name = (
            db.query(models.User)
            .filter(
                models.User.email == "admin@lab.edu",
                models.User.full_name == "Dra. Elena Rostova (Administradora)",
            )
            .first()
            is not None
        )
        needs_seed = (
            db.query(models.Career).count() < 5
            or db.query(models.User).count() == 0
            or db.query(models.Equipment).count() < 25
            or db.query(models.Equipment).filter(models.Equipment.career_id.is_(None)).count() > 0
            or db.query(models.User).filter(models.User.career_id.is_(None)).count() > 0
            or misassigned_legacy
            or legacy_admin_name
        )
        if auto_seed and needs_seed:
            if is_demo_mode() or os.environ.get("INITIAL_ADMIN_PASSWORD", "").strip():
                db.close()
                from .seed import seed_database

                seed_database()
                db = database.SessionLocal()
        expire_overdue_reservations(db)
    except Exception:
        db.rollback()
    finally:
        db.close()

    sweeper_task = asyncio.create_task(_expiration_sweeper_loop())
    try:
        yield
    finally:
        sweeper_task.cancel()
        try:
            await sweeper_task
        except asyncio.CancelledError:
            pass


# Initialize DB tables & run non-destructive column migrations
models.Base.metadata.create_all(bind=database.engine)
ensure_schema_migrations(database.engine)

limiter = Limiter(key_func=get_client_ip)

app = FastAPI(
    title="PrestaLab — Sistema de Préstamos de Equipos de Laboratorio",
    description="API Backend con FastAPI, SQLite, JWT Auth y WebSocket Realtime",
    version="2.1.0",
    docs_url="/docs" if EXPOSE_DOCS else None,
    redoc_url="/redoc" if EXPOSE_DOCS else None,
    openapi_url="/openapi.json" if EXPOSE_DOCS else None,
    lifespan=lifespan,
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Uploads directory
UPLOAD_DIR = os.environ.get(
    "UPLOAD_DIR", os.path.join(os.path.dirname(__file__), "uploads")
).strip() or os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# Hardened CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(), geolocation=()"
    if request.url.path.startswith("/uploads/"):
        response.headers["Content-Security-Policy"] = (
            "default-src 'none'; img-src 'self'; sandbox"
        )
    return response


def log_activity(
    db: Session,
    background_tasks: BackgroundTasks,
    event_type: str,
    title: str,
    detail: str,
    actor_name: str,
    actor_role: str,
    loan_id: Optional[int] = None,
    equipment_id: Optional[int] = None,
    target_user_id: Optional[int] = None,
    career_id: Optional[int] = None,
) -> models.ActivityLog:
    """Persists an activity event and schedules a career/role-scoped WebSocket broadcast."""
    entry = models.ActivityLog(
        timestamp=datetime.utcnow(),
        event_type=event_type,
        title=title,
        detail=detail,
        actor_name=actor_name,
        actor_role=actor_role,
        loan_id=loan_id,
        equipment_id=equipment_id,
        target_user_id=target_user_id,
        career_id=career_id,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)

    event_payload = {
        "id": entry.id,
        "timestamp": f"{entry.timestamp.isoformat()}Z",
        "event_type": entry.event_type,
        "title": entry.title,
        "detail": entry.detail,
        "actor_name": entry.actor_name,
        "actor_role": entry.actor_role,
        "loan_id": entry.loan_id,
        "equipment_id": entry.equipment_id,
        "career_id": entry.career_id,
    }
    background_tasks.add_task(
        realtime_manager.broadcast_event,
        event_payload,
        target_user_id,
        career_id,
    )
    return entry


def _issue_token_response(user: models.User) -> dict:
    access_token = auth.create_access_token(data={"sub": user.email, "role": user.role})
    career = user.career
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "status": user.status,
        "suspension_reason": user.suspension_reason,
        "career_id": user.career_id,
        "career_slug": career.slug if career else None,
        "career_name": career.name if career else None,
        "career_short_name": career.short_name if career else None,
        "career_code": career.code if career else None,
    }


# --- CAREERS ENDPOINT ---
@app.get("/api/careers", response_model=List[schemas.CareerResponse])
def list_careers(db: Session = Depends(database.get_db)):
    return db.query(models.Career).order_by(models.Career.id.asc()).all()


# --- AUTH ENDPOINTS ---
@app.post("/api/auth/register", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def register_student(
    request: Request,
    user_data: schemas.UserCreate,
    db: Session = Depends(database.get_db),
):
    existing_user = db.query(models.User).filter(models.User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="El correo electrónico ya está registrado.")

    career = db.query(models.Career).filter(models.Career.id == user_data.career_id).first()
    if not career:
        raise HTTPException(status_code=400, detail="La carrera seleccionada no es válida.")

    hashed_pwd = auth.get_password_hash(user_data.password)
    new_user = models.User(
        full_name=user_data.full_name.strip(),
        email=user_data.email,
        hashed_password=hashed_pwd,
        role=models.UserRole.STUDENT.value,
        status=models.UserStatus.ACTIVE.value,
        student_id_number=user_data.student_id_number,
        phone=user_data.phone,
        career_id=career.id,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@app.post("/api/auth/login", response_model=schemas.Token)
@limiter.limit("30/minute")
def login(
    request: Request,
    username: str = Form(...),
    password: str = Form(...),
    db: Session = Depends(database.get_db),
):
    user = db.query(models.User).filter(models.User.email == username).first()
    if not user or not auth.verify_password(password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Correo electrónico o contraseña incorrectos.")

    if user.status == models.UserStatus.BLOCKED.value:
        reason_suffix = f": {user.suspension_reason}" if user.suspension_reason else ""
        raise HTTPException(
            status_code=403,
            detail=f"Tu cuenta se encuentra sancionada/bloqueada{reason_suffix}. Contacta al administrador.",
        )

    return _issue_token_response(user)


@app.post("/api/auth/demo-login", response_model=schemas.Token)
@limiter.limit("30/minute")
def demo_login(
    request: Request,
    payload: schemas.DemoLoginRequest,
    db: Session = Depends(database.get_db),
):
    if not is_demo_mode():
        raise HTTPException(
            status_code=403,
            detail="El acceso rápido de demostración está deshabilitado en este servidor.",
        )

    target_slug = (payload.career_slug or "software").strip().lower()
    career = db.query(models.Career).filter(models.Career.slug == target_slug).first()
    if not career:
        raise HTTPException(status_code=404, detail="La carrera seleccionada para demostración no existe.")

    user = (
        db.query(models.User)
        .filter(
            models.User.role == payload.role,
            models.User.career_id == career.id,
            models.User.status == models.UserStatus.ACTIVE.value,
        )
        .order_by(models.User.id.asc())
        .first()
    )
    if not user:
        user = (
            db.query(models.User)
            .filter(
                models.User.role == payload.role,
                models.User.career_id == career.id,
            )
            .first()
        )
    if not user:
        raise HTTPException(
            status_code=404,
            detail="La cuenta de demostración no está disponible en la base de datos.",
        )

    if user.status == models.UserStatus.BLOCKED.value:
        reason_suffix = f": {user.suspension_reason}" if user.suspension_reason else ""
        raise HTTPException(
            status_code=403,
            detail=f"Tu cuenta se encuentra sancionada/bloqueada{reason_suffix}. Contacta al administrador.",
        )

    return _issue_token_response(user)


@app.get("/api/auth/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


# --- UPLOAD ENDPOINT ---
@app.post("/api/upload")
@limiter.limit("20/minute")
async def upload_file(
    request: Request,
    file: UploadFile = File(...),
    current_user: models.User = Depends(auth.get_current_user),
):
    original_name = os.path.basename(file.filename or "")
    _, ext = os.path.splitext(original_name)
    if ext.lower() not in ALLOWED_UPLOAD_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Formato de archivo no permitido. Usa únicamente imágenes JPG, PNG o WEBP.",
        )

    chunks = bytearray()
    total_size = 0
    while True:
        chunk = await file.read(UPLOAD_CHUNK_SIZE)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="La imagen supera el tamaño máximo permitido de 5 MB.",
            )
        chunks.extend(chunk)

    content = bytes(chunks)
    if not _has_valid_image_magic_bytes(content):
        raise HTTPException(
            status_code=400,
            detail="El contenido del archivo no corresponde a una imagen JPG, PNG o WEBP válida.",
        )

    try:
        with Image.open(io.BytesIO(content)) as img:
            img_format = (img.format or "").upper()
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="No se pudo verificar la integridad de la imagen cargada.",
        )

    safe_ext = FORMAT_TO_EXTENSION.get(img_format)
    if not safe_ext:
        raise HTTPException(
            status_code=400,
            detail="Tipo de imagen no admitido. Solo se permiten JPG, PNG y WEBP.",
        )

    filename = f"{uuid.uuid4().hex}.{safe_ext}"
    file_path = os.path.join(UPLOAD_DIR, filename)

    with open(file_path, "wb") as buffer:
        buffer.write(content)

    url = f"/uploads/{filename}"
    return {"url": url, "filename": filename}


# --- PICKUP SETTINGS ENDPOINTS ---
@app.get("/api/settings/pickup", response_model=schemas.PickupSettingsResponse)
def get_pickup_settings(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    return {
        "qr_expire_minutes": get_qr_expire_minutes(db, current_user.career_id),
        "max_active_qr_per_student": MAX_ACTIVE_QR_PER_STUDENT,
    }


@app.put("/api/settings/pickup", response_model=schemas.PickupSettingsResponse)
def update_pickup_settings(
    settings_data: schemas.PickupSettingsUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    setting_key = _qr_setting_key(admin.career_id)
    setting = (
        db.query(models.SystemSetting)
        .filter(models.SystemSetting.key == setting_key)
        .first()
    )
    if setting:
        setting.value = str(settings_data.qr_expire_minutes)
    else:
        setting = models.SystemSetting(
            key=setting_key,
            value=str(settings_data.qr_expire_minutes),
        )
        db.add(setting)
    db.commit()

    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type="settings_updated",
        title="Vigencia QR actualizada",
        detail=f"Tiempo límite de recolección fijado en {settings_data.qr_expire_minutes} min",
        actor_name=admin.full_name,
        actor_role=admin.role,
        career_id=admin.career_id,
    )
    return {
        "qr_expire_minutes": settings_data.qr_expire_minutes,
        "max_active_qr_per_student": MAX_ACTIVE_QR_PER_STUDENT,
    }


# --- EQUIPMENT ENDPOINTS ---
@app.get("/api/equipment", response_model=List[schemas.EquipmentResponse])
def get_all_equipment(
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))
    return (
        db.query(models.Equipment)
        .filter(models.Equipment.career_id == current_user.career_id)
        .order_by(models.Equipment.id.asc())
        .all()
    )


@app.get("/api/equipment/{equipment_id}", response_model=schemas.EquipmentResponse)
def get_equipment_by_id(
    equipment_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))
    eq = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="Equipo no encontrado.")
    if eq.career_id != current_user.career_id:
        raise HTTPException(
            status_code=403,
            detail="No tienes acceso a equipos de otra carrera.",
        )
    return eq


@app.post("/api/equipment", response_model=schemas.EquipmentResponse, status_code=status.HTTP_201_CREATED)
def create_equipment(
    eq_data: schemas.EquipmentCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    if admin.career_id is None:
        raise HTTPException(
            status_code=400,
            detail="Tu cuenta de administrador no tiene una carrera asignada.",
        )
    payload = eq_data.model_dump()
    if isinstance(payload.get("status"), models.EquipmentStatus):
        payload["status"] = payload["status"].value
    if payload["available_quantity"] > payload["total_quantity"]:
        raise HTTPException(
            status_code=400,
            detail="La cantidad disponible no puede ser mayor que la cantidad total.",
        )
    payload["career_id"] = admin.career_id

    new_eq = models.Equipment(**payload)
    db.add(new_eq)
    db.commit()
    db.refresh(new_eq)

    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type="inventory_created",
        title=f"Equipo añadido · {new_eq.serial_number or f'EQ-{new_eq.id}'}",
        detail=f"{new_eq.name} ({new_eq.total_quantity} unidades) en {new_eq.location}",
        actor_name=admin.full_name,
        actor_role=admin.role,
        equipment_id=new_eq.id,
        career_id=admin.career_id,
    )
    return new_eq


@app.put("/api/equipment/{equipment_id}", response_model=schemas.EquipmentResponse)
def update_equipment(
    equipment_id: int,
    eq_data: schemas.EquipmentUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    eq = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="Equipo no encontrado.")
    if eq.career_id != admin.career_id:
        raise HTTPException(
            status_code=403,
            detail="No puedes modificar equipos pertenecientes a otra carrera.",
        )

    update_data = eq_data.model_dump(exclude_unset=True)
    if isinstance(update_data.get("status"), models.EquipmentStatus):
        update_data["status"] = update_data["status"].value

    next_total = update_data.get("total_quantity", eq.total_quantity)
    next_avail = update_data.get("available_quantity", eq.available_quantity)
    if next_avail > next_total:
        raise HTTPException(
            status_code=400,
            detail="La cantidad disponible no puede ser mayor que la cantidad total.",
        )

    for key, val in update_data.items():
        setattr(eq, key, val)

    db.commit()
    db.refresh(eq)

    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type="inventory_updated",
        title=f"Inventario actualizado · {eq.serial_number or f'EQ-{eq.id}'}",
        detail=f"{eq.name} ({eq.available_quantity}/{eq.total_quantity} disp.)",
        actor_name=admin.full_name,
        actor_role=admin.role,
        equipment_id=eq.id,
        career_id=eq.career_id,
    )
    return eq


@app.delete("/api/equipment/{equipment_id}")
def delete_equipment(
    equipment_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))
    eq = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="Equipo no encontrado.")
    if eq.career_id != admin.career_id:
        raise HTTPException(
            status_code=403,
            detail="No puedes eliminar equipos pertenecientes a otra carrera.",
        )

    has_active_loans = (
        db.query(models.Loan)
        .filter(
            models.Loan.equipment_id == equipment_id,
            models.Loan.status.in_([models.LoanStatus.PENDING.value, models.LoanStatus.APPROVED.value]),
        )
        .first()
        is not None
    )
    if has_active_loans:
        raise HTTPException(
            status_code=409,
            detail="No se puede eliminar un equipo con solicitudes o préstamos activos.",
        )

    eq_name = eq.name
    eq_code = eq.serial_number or f"EQ-{eq.id}"
    eq_career_id = eq.career_id
    db.delete(eq)
    db.commit()

    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type="inventory_deleted",
        title=f"Equipo retirado · {eq_code}",
        detail=f"{eq_name} fue eliminado del inventario.",
        actor_name=admin.full_name,
        actor_role=admin.role,
        career_id=eq_career_id,
    )
    return {"message": "Equipo eliminado exitosamente."}


# --- LOAN ENDPOINTS ---
@app.get("/api/loans", response_model=List[schemas.LoanResponse])
def get_loans(
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))
    if current_user.role == models.UserRole.ADMIN.value:
        return (
            db.query(models.Loan)
            .join(models.Equipment, models.Loan.equipment_id == models.Equipment.id)
            .filter(models.Equipment.career_id == current_user.career_id)
            .order_by(models.Loan.request_date.desc())
            .all()
        )
    return (
        db.query(models.Loan)
        .filter(models.Loan.student_id == current_user.id)
        .order_by(models.Loan.request_date.desc())
        .all()
    )


@app.post("/api/loans", response_model=schemas.LoanResponse, status_code=status.HTTP_201_CREATED)
def request_loan(
    loan_data: schemas.LoanCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    if current_user.role != models.UserRole.STUDENT.value:
        raise HTTPException(
            status_code=403,
            detail="Solo las cuentas de estudiante pueden solicitar préstamos de equipo.",
        )

    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))

    eq = db.query(models.Equipment).filter(models.Equipment.id == loan_data.equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="El equipo solicitado no existe.")
    if eq.career_id != current_user.career_id:
        raise HTTPException(
            status_code=403,
            detail="Solo puedes solicitar equipos asignados a tu carrera.",
        )

    active_qr_count = (
        db.query(models.Loan)
        .filter(
            models.Loan.student_id == current_user.id,
            models.Loan.status == models.LoanStatus.PENDING.value,
        )
        .count()
    )
    if active_qr_count >= MAX_ACTIVE_QR_PER_STUDENT:
        raise HTTPException(
            status_code=400,
            detail=f"Ya tienes {MAX_ACTIVE_QR_PER_STUDENT} reservas QR activas en espera. Recógelas o cancélalas antes de solicitar otro equipo.",
        )

    # Atomically reserve stock immediately while the QR pickup window is active
    updated_rows = (
        db.query(models.Equipment)
        .filter(
            models.Equipment.id == loan_data.equipment_id,
            models.Equipment.available_quantity >= loan_data.quantity,
        )
        .update(
            {
                models.Equipment.available_quantity: (
                    models.Equipment.available_quantity - loan_data.quantity
                )
            },
            synchronize_session="fetch",
        )
    )
    if updated_rows == 0:
        raise HTTPException(
            status_code=400,
            detail="No hay suficiente stock disponible para este equipo.",
        )
    db.flush()
    eq = db.query(models.Equipment).filter(models.Equipment.id == loan_data.equipment_id).first()
    if eq and eq.available_quantity == 0:
        eq.status = models.EquipmentStatus.OUT_OF_STOCK.value

    expire_minutes = get_qr_expire_minutes(db, current_user.career_id)
    now_utc = datetime.utcnow()
    qr_expires_at = now_utc + timedelta(minutes=expire_minutes)
    start_date_value = (loan_data.start_date or "").strip() or now_utc.strftime("%Y-%m-%d")

    new_loan = models.Loan(
        student_id=current_user.id,
        equipment_id=loan_data.equipment_id,
        quantity=loan_data.quantity,
        status=models.LoanStatus.PENDING.value,
        start_date=start_date_value,
        expected_return_date=loan_data.expected_return_date,
        request_reason=loan_data.request_reason,
        qr_expires_at=qr_expires_at,
        stock_reserved=1,
    )
    db.add(new_loan)
    db.flush()
    new_loan.pickup_code = generate_pickup_code(new_loan.id)
    db.commit()
    db.refresh(new_loan)

    folio = f"PR-{new_loan.id:04d}"
    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type="loan_requested",
        title=f"Nueva solicitud · {folio}",
        detail=f"{current_user.full_name} solicitó {new_loan.quantity}× {eq.name} (QR {new_loan.pickup_code}, vence en {expire_minutes} min)",
        actor_name=current_user.full_name,
        actor_role=current_user.role,
        loan_id=new_loan.id,
        equipment_id=eq.id,
        target_user_id=current_user.id,
        career_id=eq.career_id,
    )
    return new_loan


@app.get("/api/loans/pickup/{code}", response_model=schemas.LoanResponse)
@limiter.limit("60/minute")
def lookup_loan_by_pickup_code(
    request: Request,
    code: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))
    normalized = normalize_pickup_code(code)
    if not normalized:
        raise HTTPException(status_code=400, detail="Código de pedido inválido.")

    loan = (
        db.query(models.Loan)
        .filter(func.upper(models.Loan.pickup_code) == normalized)
        .first()
    )
    if not loan:
        raise HTTPException(
            status_code=404,
            detail="No se encontró ningún pedido con ese código QR o número de pedido.",
        )
    if not loan.equipment or loan.equipment.career_id != admin.career_id:
        raise HTTPException(
            status_code=403,
            detail="Este código QR pertenece a otra carrera y no puede gestionarse desde tu coordinación.",
        )
    return loan


@app.post("/api/loans/pickup/{code}/confirm", response_model=schemas.LoanResponse)
@limiter.limit("60/minute")
def confirm_pickup_by_code(
    request: Request,
    code: str,
    confirm_data: schemas.PickupConfirmRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))
    normalized = normalize_pickup_code(code)
    if not normalized:
        raise HTTPException(status_code=400, detail="Código de pedido inválido.")

    loan = (
        db.query(models.Loan)
        .filter(func.upper(models.Loan.pickup_code) == normalized)
        .first()
    )
    if not loan:
        raise HTTPException(
            status_code=404,
            detail="No se encontró ningún pedido con ese código QR o número de pedido.",
        )
    if not loan.equipment or loan.equipment.career_id != admin.career_id:
        raise HTTPException(
            status_code=403,
            detail="Este pedido pertenece a otra carrera y no puede confirmarse desde tu coordinación.",
        )

    if loan.status == models.LoanStatus.EXPIRED.value:
        raise HTTPException(
            status_code=409,
            detail="Esta reserva QR expiró y el stock fue liberado. El estudiante debe generar una nueva solicitud.",
        )
    if loan.status == models.LoanStatus.APPROVED.value:
        raise HTTPException(
            status_code=409,
            detail="Este préstamo ya fue entregado y aprobado anteriormente.",
        )
    if loan.status != models.LoanStatus.PENDING.value:
        raise HTTPException(
            status_code=400,
            detail=f"Esta solicitud ya no está pendiente de entrega (estado actual: {loan.status}).",
        )

    if loan.student and loan.student.status == models.UserStatus.BLOCKED.value:
        raise HTTPException(
            status_code=403,
            detail="La cuenta del estudiante se encuentra sancionada/bloqueada y no puede retirar equipo.",
        )

    if loan.stock_reserved == 0:
        updated_rows = (
            db.query(models.Equipment)
            .filter(
                models.Equipment.id == loan.equipment_id,
                models.Equipment.available_quantity >= loan.quantity,
            )
            .update(
                {
                    models.Equipment.available_quantity: (
                        models.Equipment.available_quantity - loan.quantity
                    )
                },
                synchronize_session="fetch",
            )
        )
        if updated_rows == 0:
            raise HTTPException(
                status_code=400,
                detail="No hay suficiente disponibilidad del equipo para aprobar.",
            )
        db.flush()
        loan.stock_reserved = 1
        eq = db.query(models.Equipment).filter(models.Equipment.id == loan.equipment_id).first()
        if eq and eq.available_quantity == 0:
            eq.status = models.EquipmentStatus.OUT_OF_STOCK.value
    else:
        eq = db.query(models.Equipment).filter(models.Equipment.id == loan.equipment_id).first()

    loan.status = models.LoanStatus.APPROVED.value
    loan.pickup_verified_at = datetime.utcnow()
    if confirm_data.admin_notes:
        loan.admin_notes = confirm_data.admin_notes
    if confirm_data.checkout_photo_url:
        loan.checkout_photo_url = confirm_data.checkout_photo_url
    if confirm_data.checkout_notes:
        loan.checkout_notes = confirm_data.checkout_notes

    db.commit()
    db.refresh(loan)

    folio = f"PR-{loan.id:04d}"
    eq_name = eq.name if eq else f"Equipo #{loan.equipment_id}"
    student_name = loan.student.full_name if loan.student else "Estudiante"
    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type="loan_approved",
        title=f"Entrega verificada por QR · {folio}",
        detail=f"{eq_name} ({loan.quantity} u.) · {student_name}",
        actor_name=admin.full_name,
        actor_role=admin.role,
        loan_id=loan.id,
        equipment_id=loan.equipment_id,
        target_user_id=loan.student_id,
        career_id=eq.career_id if eq else admin.career_id,
    )
    return loan


@app.put("/api/loans/{loan_id}/status", response_model=schemas.LoanResponse)
def update_loan_status(
    loan_id: int,
    status_update: schemas.LoanStatusUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))
    loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Préstamo no encontrado.")
    if not loan.equipment or loan.equipment.career_id != admin.career_id:
        raise HTTPException(
            status_code=403,
            detail="No puedes modificar préstamos de otra carrera.",
        )

    if loan.status == models.LoanStatus.EXPIRED.value:
        raise HTTPException(
            status_code=400,
            detail="Esta reserva QR expiró y su stock ya fue liberado.",
        )

    if loan.status != models.LoanStatus.PENDING.value:
        raise HTTPException(
            status_code=400,
            detail="Solo se puede cambiar el estado de solicitudes que estén en estado PENDIENTE.",
        )

    new_status = status_update.status.value
    if new_status not in {
        models.LoanStatus.APPROVED.value,
        models.LoanStatus.REJECTED.value,
        models.LoanStatus.CANCELLED.value,
    }:
        raise HTTPException(
            status_code=400,
            detail="Transición de estado no permitida desde PENDIENTE.",
        )

    if new_status == models.LoanStatus.APPROVED.value:
        if loan.pickup_code:
            raise HTTPException(
                status_code=400,
                detail="Para aprobar esta solicitud debes escanear el código QR o ingresar el código de pedido del estudiante.",
            )
        if loan.stock_reserved == 0:
            updated_rows = (
                db.query(models.Equipment)
                .filter(
                    models.Equipment.id == loan.equipment_id,
                    models.Equipment.available_quantity >= loan.quantity,
                )
                .update(
                    {
                        models.Equipment.available_quantity: (
                            models.Equipment.available_quantity - loan.quantity
                        )
                    },
                    synchronize_session="fetch",
                )
            )
            if updated_rows == 0:
                raise HTTPException(
                    status_code=400,
                    detail="No hay suficiente disponibilidad del equipo para aprobar.",
                )
            db.flush()
            loan.stock_reserved = 1
            eq = db.query(models.Equipment).filter(models.Equipment.id == loan.equipment_id).first()
            if eq and eq.available_quantity == 0:
                eq.status = models.EquipmentStatus.OUT_OF_STOCK.value
        else:
            eq = db.query(models.Equipment).filter(models.Equipment.id == loan.equipment_id).first()
        loan.pickup_verified_at = datetime.utcnow()
    else:
        if loan.stock_reserved == 1:
            eq = _restore_equipment_stock(db, loan.equipment_id, loan.quantity)
            loan.stock_reserved = 0
        else:
            eq = db.query(models.Equipment).filter(models.Equipment.id == loan.equipment_id).first()

    loan.status = new_status
    if status_update.admin_notes:
        loan.admin_notes = status_update.admin_notes
    if status_update.checkout_photo_url:
        loan.checkout_photo_url = status_update.checkout_photo_url
    if status_update.checkout_notes:
        loan.checkout_notes = status_update.checkout_notes

    db.commit()
    db.refresh(loan)

    folio = f"PR-{loan.id:04d}"
    event_meta = {
        models.LoanStatus.APPROVED.value: ("loan_approved", "Reserva aprobada"),
        models.LoanStatus.REJECTED.value: ("loan_rejected", "Solicitud rechazada"),
        models.LoanStatus.CANCELLED.value: ("loan_cancelled", "Solicitud cancelada"),
    }.get(new_status, ("loan_updated", "Estado actualizado"))

    eq_name = eq.name if eq else f"Equipo #{loan.equipment_id}"
    student_name = loan.student.full_name if loan.student else "Estudiante"
    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type=event_meta[0],
        title=f"{event_meta[1]} · {folio}",
        detail=f"{eq_name} ({loan.quantity} u.) · {student_name}",
        actor_name=admin.full_name,
        actor_role=admin.role,
        loan_id=loan.id,
        equipment_id=loan.equipment_id,
        target_user_id=loan.student_id,
        career_id=eq.career_id if eq else admin.career_id,
    )
    return loan


@app.put("/api/loans/{loan_id}/cancel", response_model=schemas.LoanResponse)
def cancel_loan(
    loan_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    _schedule_broadcasts(background_tasks, expire_overdue_reservations(db))
    loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Préstamo no encontrado.")

    if current_user.role == models.UserRole.ADMIN.value:
        if not loan.equipment or loan.equipment.career_id != current_user.career_id:
            raise HTTPException(
                status_code=403,
                detail="No puedes cancelar solicitudes pertenecientes a otra carrera.",
            )
    elif loan.student_id != current_user.id:
        raise HTTPException(status_code=403, detail="No tienes permiso para cancelar esta solicitud.")

    if loan.status == models.LoanStatus.EXPIRED.value:
        raise HTTPException(
            status_code=400,
            detail="Esta reserva QR ya expiró y el stock fue liberado.",
        )

    if loan.status != models.LoanStatus.PENDING.value:
        raise HTTPException(status_code=400, detail="Solo se pueden cancelar solicitudes pendientes.")

    was_reserved = loan.stock_reserved == 1
    updated = (
        db.query(models.Loan)
        .filter(
            models.Loan.id == loan.id,
            models.Loan.status == models.LoanStatus.PENDING.value,
        )
        .update(
            {
                models.Loan.status: models.LoanStatus.CANCELLED.value,
                models.Loan.stock_reserved: 0,
            },
            synchronize_session="fetch",
        )
    )
    if updated != 1:
        raise HTTPException(status_code=400, detail="Solo se pueden cancelar solicitudes pendientes.")

    if was_reserved:
        _restore_equipment_stock(db, loan.equipment_id, loan.quantity)

    db.commit()
    db.refresh(loan)

    folio = f"PR-{loan.id:04d}"
    eq_name = loan.equipment.name if loan.equipment else f"Equipo #{loan.equipment_id}"
    loan_career_id = loan.equipment.career_id if loan.equipment else current_user.career_id
    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type="loan_cancelled",
        title=f"Solicitud cancelada · {folio}",
        detail=f"{eq_name} ({loan.quantity} u.) · {current_user.full_name}",
        actor_name=current_user.full_name,
        actor_role=current_user.role,
        loan_id=loan.id,
        equipment_id=loan.equipment_id,
        target_user_id=loan.student_id,
        career_id=loan_career_id,
    )
    return loan


@app.put("/api/loans/{loan_id}/return", response_model=schemas.LoanResponse)
def process_loan_return(
    loan_id: int,
    return_data: schemas.LoanReturnProcess,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Préstamo no encontrado.")
    if not loan.equipment or loan.equipment.career_id != admin.career_id:
        raise HTTPException(
            status_code=403,
            detail="No puedes registrar devoluciones de otra carrera.",
        )

    if loan.status == models.LoanStatus.RETURNED.value:
        raise HTTPException(status_code=400, detail="Este préstamo ya ha sido registrado como devuelto.")
    if loan.status != models.LoanStatus.APPROVED.value:
        raise HTTPException(
            status_code=400,
            detail="Solo se pueden registrar devoluciones de préstamos aprobados.",
        )

    # Update Loan info
    loan.status = models.LoanStatus.RETURNED.value
    loan.stock_reserved = 0
    loan.actual_return_date = datetime.utcnow()
    loan.return_photo_url = return_data.return_photo_url
    loan.return_rating = return_data.return_rating
    loan.return_comments = return_data.return_comments
    if return_data.admin_notes:
        loan.admin_notes = return_data.admin_notes

    # Restore Equipment quantity atomically
    eq = _restore_equipment_stock(db, loan.equipment_id, loan.quantity)

    # Update Student Status if requested by Admin
    student_suspended = False
    student = None
    if return_data.update_student_status:
        next_student_status = return_data.update_student_status.value
        student = db.query(models.User).filter(models.User.id == loan.student_id).first()
        if student:
            student.status = next_student_status
            if next_student_status == models.UserStatus.BLOCKED.value:
                student.suspension_reason = (
                    (return_data.suspension_reason or "").strip()
                    or return_data.return_comments.strip()
                    or "Sanción registrada al devolver equipo"
                )
                student_suspended = True
            elif next_student_status == models.UserStatus.ACTIVE.value:
                student.suspension_reason = None

    db.commit()
    db.refresh(loan)

    folio = f"PR-{loan.id:04d}"
    eq_name = eq.name if eq else f"Equipo #{loan.equipment_id}"
    student_name = loan.student.full_name if loan.student else "Estudiante"
    career_id = eq.career_id if eq else admin.career_id
    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type="loan_returned",
        title=f"Devolución completada · {folio}",
        detail=f"{eq_name} ({loan.quantity} u.) · {student_name}",
        actor_name=admin.full_name,
        actor_role=admin.role,
        loan_id=loan.id,
        equipment_id=loan.equipment_id,
        target_user_id=loan.student_id,
        career_id=career_id,
    )

    if student_suspended and student:
        log_activity(
            db=db,
            background_tasks=background_tasks,
            event_type="student_suspended",
            title=f"Cuenta sancionada · {student.student_id_number or student.email}",
            detail=f"{student.full_name}: {student.suspension_reason}",
            actor_name=admin.full_name,
            actor_role=admin.role,
            loan_id=loan.id,
            target_user_id=student.id,
            career_id=career_id,
        )

    return loan


# --- USERS MANAGEMENT (ADMIN) ---
@app.get("/api/users", response_model=List[schemas.UserResponse])
def get_users(
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    return (
        db.query(models.User)
        .filter(models.User.career_id == admin.career_id)
        .order_by(models.User.id.asc())
        .all()
    )


@app.put("/api/users/{user_id}/status", response_model=schemas.UserResponse)
def update_user_status(
    user_id: int,
    status_update: schemas.UserStatusUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin),
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    if user.career_id != admin.career_id:
        raise HTTPException(
            status_code=403,
            detail="No puedes modificar usuarios pertenecientes a otra carrera.",
        )
    if user.id == admin.id:
        raise HTTPException(
            status_code=400,
            detail="No puedes suspender tu propia cuenta de administrador.",
        )

    next_status = status_update.status.value
    user.status = next_status
    if next_status == models.UserStatus.BLOCKED.value:
        clean_reason = (status_update.suspension_reason or "").strip()
        user.suspension_reason = clean_reason if clean_reason else "Sanción administrativa"
        event_type = "student_suspended"
        title = f"Cuenta sancionada · {user.student_id_number or user.email}"
        detail = f"{user.full_name}: {user.suspension_reason}"
    else:
        user.suspension_reason = None
        event_type = "student_reactivated"
        title = f"Cuenta rehabilitada · {user.student_id_number or user.email}"
        detail = f"{user.full_name} habilitado nuevamente para solicitar equipos."

    db.commit()
    db.refresh(user)

    log_activity(
        db=db,
        background_tasks=background_tasks,
        event_type=event_type,
        title=title,
        detail=detail,
        actor_name=admin.full_name,
        actor_role=admin.role,
        target_user_id=user.id,
        career_id=admin.career_id,
    )
    return user


# --- ACTIVITY LOGS & WEBSOCKET REALTIME ---
@app.get("/api/activities", response_model=List[schemas.ActivityLogResponse])
def get_activities(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    query = db.query(models.ActivityLog).filter(
        models.ActivityLog.career_id == current_user.career_id
    )
    if current_user.role != models.UserRole.ADMIN.value:
        own_loan_ids_subq = (
            db.query(models.Loan.id)
            .filter(models.Loan.student_id == current_user.id)
            .subquery()
        )
        query = query.filter(
            or_(
                models.ActivityLog.event_type.in_(PUBLIC_STUDENT_EVENT_TYPES),
                models.ActivityLog.target_user_id == current_user.id,
                models.ActivityLog.loan_id.in_(own_loan_ids_subq),
            )
        ).filter(
            or_(
                models.ActivityLog.event_type.notin_(
                    ["student_suspended", "student_reactivated"]
                ),
                models.ActivityLog.target_user_id == current_user.id,
            )
        )

    return (
        query.order_by(models.ActivityLog.timestamp.desc())
        .limit(60)
        .all()
    )


@app.websocket("/api/ws")
async def websocket_endpoint(websocket: WebSocket):
    if not _is_allowed_ws_origin(websocket):
        await websocket.close(code=1008)
        return

    token = websocket.query_params.get("token", "").strip()
    if not token:
        auth_header = websocket.headers.get("authorization", "")
        if auth_header.lower().startswith("bearer "):
            token = auth_header[7:].strip()

    db = database.SessionLocal()
    try:
        user = auth.get_user_from_token(token, db)
        user_career_id = user.career_id if user else None
    finally:
        db.close()

    if not user:
        await websocket.close(code=1008)
        return

    await realtime_manager.connect(
        websocket,
        user_id=user.id,
        name=user.full_name,
        role=user.role,
        career_id=user_career_id,
    )
    try:
        await realtime_manager.broadcast_presence(career_id=user_career_id)
        while True:
            # Keep socket alive; identity is exclusively derived from verified JWT + DB.
            await websocket.receive_text()
    except WebSocketDisconnect:
        realtime_manager.disconnect(websocket)
        await realtime_manager.broadcast_presence(career_id=user_career_id)
    except Exception:
        realtime_manager.disconnect(websocket)
        await realtime_manager.broadcast_presence(career_id=user_career_id)


# --- HEALTH CHECK ---
@app.api_route("/api/health", methods=["GET", "HEAD"])
def health_check(db: Session = Depends(database.get_db)):
    db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "service": "prestalab",
        "database": "connected",
        "engine": database.engine.dialect.name,
    }


# --- SERVE BUILT FRONTEND SPA (PRODUCTION / RENDER SINGLE-SERVICE) ---
_FRONTEND_DIST_DIR = os.path.realpath(
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend", "dist")
)
_FRONTEND_INDEX_FILE = os.path.join(_FRONTEND_DIST_DIR, "index.html")

if os.path.isfile(_FRONTEND_INDEX_FILE):
    _FRONTEND_ASSETS_DIR = os.path.join(_FRONTEND_DIST_DIR, "assets")
    if os.path.isdir(_FRONTEND_ASSETS_DIR):
        app.mount("/assets", StaticFiles(directory=_FRONTEND_ASSETS_DIR), name="frontend-assets")

    @app.api_route("/{full_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def serve_frontend_spa(full_path: str):
        # Never shadow API or upload routes
        if full_path.startswith("api/") or full_path == "api" or full_path.startswith("uploads/"):
            raise HTTPException(status_code=404, detail="Recurso no encontrado.")

        if full_path:
            safe_rel = full_path.lstrip("/\\")
            candidate = os.path.realpath(os.path.join(_FRONTEND_DIST_DIR, safe_rel))
            try:
                within_dist = os.path.commonpath([_FRONTEND_DIST_DIR, candidate]) == _FRONTEND_DIST_DIR
            except ValueError:
                within_dist = False
            if within_dist and os.path.isfile(candidate):
                return FileResponse(candidate)

        return FileResponse(_FRONTEND_INDEX_FILE)
