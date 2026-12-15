import os
import uuid
from typing import List, Optional
from datetime import datetime
from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from . import database, models, schemas, auth, aws_services, seed

# Initialize DB tables and seed initial demo data if database is empty
models.Base.metadata.create_all(bind=database.engine)
try:
    with database.SessionLocal() as _init_db:
        if _init_db.query(models.User).count() == 0:
            seed.seed_database()
except Exception as _seed_exc:
    print(f"[startup] Aviso al verificar seed inicial: {_seed_exc}")

app = FastAPI(
    title="Presta-Lab — Sistema de Préstamos de Equipos de Laboratorio",
    description="API Backend con FastAPI, PostgreSQL 15 (RDS) / SQLite, DynamoDB, S3 y JWT Auth",
    version="1.1.0"
)

# Uploads directory (fallback local cuando S3_BUCKET_NAME no está configurado)
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# CORS middleware
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "*").strip()
allowed_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()] if allowed_origins_env != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- HEALTH CHECK ENDPOINTS (ALB / ECS / ASG) ---
@app.get("/health")
@app.get("/api/health")
def health_check(db: Session = Depends(database.get_db)):
    try:
        db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Base de datos no disponible: {exc}",
        )

    db_engine = "postgresql" if database.DATABASE_URL.startswith("postgresql") else "sqlite"
    return {
        "status": "ok",
        "service": "presta-lab-api",
        "database": db_status,
        "engine": db_engine,
        "s3_enabled": bool(aws_services.S3_BUCKET_NAME),
        "dynamodb_enabled": bool(aws_services.DDB_AUDIT_TABLE),
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }

# --- AUTH ENDPOINTS ---
@app.post("/api/auth/register", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED)
def register_student(user_data: schemas.UserCreate, db: Session = Depends(database.get_db)):
    existing_user = db.query(models.User).filter(models.User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="El correo electrónico ya está registrado.")
    
    hashed_pwd = auth.get_password_hash(user_data.password)
    new_user = models.User(
        full_name=user_data.full_name,
        email=user_data.email,
        hashed_password=hashed_pwd,
        role=models.UserRole.STUDENT.value,
        status=models.UserStatus.ACTIVE.value,
        student_id_number=user_data.student_id_number,
        phone=user_data.phone
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@app.post("/api/auth/login", response_model=schemas.Token)
def login(username: str = Form(...), password: str = Form(...), db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(models.User.email == username).first()
    if not user or not auth.verify_password(password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Correo electrónico o contraseña incorrectos.")
    
    if user.status == models.UserStatus.BLOCKED.value:
        raise HTTPException(status_code=403, detail="Tu cuenta se encuentra sancionada/bloqueada. Contacta al administrador.")
    
    access_token = auth.create_access_token(data={"sub": user.email, "role": user.role})
    aws_services.log_audit_event(
        entidad_id=f"USUARIO#{user.id}",
        tipo_evento="INICIO_SESION",
        actor_email=user.email,
        detalle={"role": user.role},
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "status": user.status
    }

@app.get("/api/auth/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user

# --- UPLOAD ENDPOINT ---
@app.post("/api/upload")
def upload_file(file: UploadFile = File(...), current_user: models.User = Depends(auth.get_current_user)):
    extension = file.filename.split(".")[-1] if "." in file.filename else "jpg"
    filename = f"{uuid.uuid4().hex}.{extension}"
    file_bytes = file.file.read()

    # Si S3 está configurado en AWS, guarda la evidencia en el bucket privado (stateless)
    s3_url = aws_services.upload_evidence_to_s3(
        file_bytes=file_bytes,
        filename=filename,
        content_type=file.content_type,
    )
    if s3_url:
        return {"url": s3_url, "filename": filename, "storage": "s3"}

    # Fallback local para desarrollo sin AWS
    file_path = os.path.join(UPLOAD_DIR, filename)
    with open(file_path, "wb") as buffer:
        buffer.write(file_bytes)
    
    url = f"/uploads/{filename}"
    return {"url": url, "filename": filename, "storage": "local"}

# --- EQUIPMENT ENDPOINTS ---
@app.get("/api/equipment", response_model=List[schemas.EquipmentResponse])
def get_all_equipment(db: Session = Depends(database.get_db)):
    return db.query(models.Equipment).all()

@app.get("/api/equipment/{equipment_id}", response_model=schemas.EquipmentResponse)
def get_equipment_by_id(equipment_id: int, db: Session = Depends(database.get_db)):
    eq = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="Equipo no encontrado.")
    return eq

@app.post("/api/equipment", response_model=schemas.EquipmentResponse, status_code=status.HTTP_201_CREATED)
def create_equipment(
    eq_data: schemas.EquipmentCreate,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin)
):
    new_eq = models.Equipment(**eq_data.dict())
    db.add(new_eq)
    db.commit()
    db.refresh(new_eq)
    return new_eq

@app.put("/api/equipment/{equipment_id}", response_model=schemas.EquipmentResponse)
def update_equipment(
    equipment_id: int,
    eq_data: schemas.EquipmentUpdate,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin)
):
    eq = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="Equipo no encontrado.")
    
    update_data = eq_data.dict(exclude_unset=True)
    for key, val in update_data.items():
        setattr(eq, key, val)
    
    db.commit()
    db.refresh(eq)
    return eq

@app.delete("/api/equipment/{equipment_id}")
def delete_equipment(
    equipment_id: int,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin)
):
    eq = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="Equipo no encontrado.")
    db.delete(eq)
    db.commit()
    return {"message": "Equipo eliminado exitosamente."}

# --- LOAN ENDPOINTS ---
@app.get("/api/loans", response_model=List[schemas.LoanResponse])
def get_loans(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.role == models.UserRole.ADMIN.value:
        return db.query(models.Loan).order_by(models.Loan.request_date.desc()).all()
    else:
        return db.query(models.Loan).filter(models.Loan.student_id == current_user.id).order_by(models.Loan.request_date.desc()).all()

@app.post("/api/loans", response_model=schemas.LoanResponse, status_code=status.HTTP_201_CREATED)
def request_loan(
    loan_data: schemas.LoanCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if current_user.status == models.UserStatus.BLOCKED.value:
        raise HTTPException(status_code=403, detail="Tu cuenta está bloqueada. No puedes solicitar préstamos.")
    
    eq = db.query(models.Equipment).filter(models.Equipment.id == loan_data.equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="El equipo solicitado no existe.")
    
    if eq.available_quantity < loan_data.quantity:
        raise HTTPException(status_code=400, detail="No hay suficiente stock disponible para este equipo.")
    
    new_loan = models.Loan(
        student_id=current_user.id,
        equipment_id=loan_data.equipment_id,
        quantity=loan_data.quantity,
        status=models.LoanStatus.PENDING.value,
        start_date=loan_data.start_date,
        expected_return_date=loan_data.expected_return_date,
        request_reason=loan_data.request_reason
    )
    db.add(new_loan)
    db.commit()
    db.refresh(new_loan)
    aws_services.log_audit_event(
        entidad_id=f"PRESTAMO#{new_loan.id}",
        tipo_evento="SOLICITUD_CREADA",
        actor_email=current_user.email,
        detalle={
            "equipment_id": new_loan.equipment_id,
            "quantity": new_loan.quantity,
            "expected_return_date": new_loan.expected_return_date,
        },
    )
    return new_loan

@app.put("/api/loans/{loan_id}/status", response_model=schemas.LoanResponse)
def update_loan_status(
    loan_id: int,
    status_update: schemas.LoanStatusUpdate,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin)
):
    loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Préstamo no encontrado.")
    
    eq_query = db.query(models.Equipment).filter(models.Equipment.id == loan.equipment_id)
    if database.DATABASE_URL.startswith("postgresql"):
        eq_query = eq_query.with_for_update()
    eq = eq_query.first()
    
    new_status = status_update.status
    if new_status == models.LoanStatus.APPROVED.value and loan.status != models.LoanStatus.APPROVED.value:
        if eq.available_quantity < loan.quantity:
            raise HTTPException(status_code=400, detail="No hay suficiente disponibilidad del equipo para aprobar.")
        eq.available_quantity -= loan.quantity
        if eq.available_quantity == 0:
            eq.status = models.EquipmentStatus.OUT_OF_STOCK.value

    loan.status = new_status
    if status_update.admin_notes:
        loan.admin_notes = status_update.admin_notes
        
    db.commit()
    db.refresh(loan)
    aws_services.log_audit_event(
        entidad_id=f"PRESTAMO#{loan.id}",
        tipo_evento=f"ESTADO_{new_status}",
        actor_email=admin.email,
        detalle={
            "equipment_id": loan.equipment_id,
            "status": new_status,
            "admin_notes": loan.admin_notes,
        },
    )
    return loan

@app.put("/api/loans/{loan_id}/return", response_model=schemas.LoanResponse)
def process_loan_return(
    loan_id: int,
    return_data: schemas.LoanReturnProcess,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin)
):
    loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Préstamo no encontrado.")
    
    if loan.status == models.LoanStatus.RETURNED.value:
        raise HTTPException(status_code=400, detail="Este préstamo ya ha sido registrado como devuelto.")
    
    # Update Loan info
    loan.status = models.LoanStatus.RETURNED.value
    loan.actual_return_date = datetime.utcnow()
    loan.return_photo_url = return_data.return_photo_url
    loan.return_rating = return_data.return_rating
    loan.return_comments = return_data.return_comments
    if return_data.admin_notes:
        loan.admin_notes = return_data.admin_notes
        
    # Restore Equipment quantity
    eq_query = db.query(models.Equipment).filter(models.Equipment.id == loan.equipment_id)
    if database.DATABASE_URL.startswith("postgresql"):
        eq_query = eq_query.with_for_update()
    eq = eq_query.first()
    if eq:
        eq.available_quantity += loan.quantity
        if eq.status == models.EquipmentStatus.OUT_OF_STOCK.value and eq.available_quantity > 0:
            eq.status = models.EquipmentStatus.AVAILABLE.value

    # Update Student Status if requested by Admin
    if return_data.update_student_status:
        student = db.query(models.User).filter(models.User.id == loan.student_id).first()
        if student:
            student.status = return_data.update_student_status

    db.commit()
    db.refresh(loan)
    aws_services.log_audit_event(
        entidad_id=f"PRESTAMO#{loan.id}",
        tipo_evento="DEVOLUCION_REGISTRADA",
        actor_email=admin.email,
        detalle={
            "equipment_id": loan.equipment_id,
            "return_rating": loan.return_rating,
            "return_photo_url": loan.return_photo_url,
            "student_status": return_data.update_student_status,
        },
    )
    return loan

# --- USERS MANAGEMENT (ADMIN) ---
@app.get("/api/users", response_model=List[schemas.UserResponse])
def get_users(
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin)
):
    return db.query(models.User).all()

@app.put("/api/users/{user_id}/status", response_model=schemas.UserResponse)
def update_user_status(
    user_id: int,
    status_update: schemas.UserStatusUpdate,
    db: Session = Depends(database.get_db),
    admin: models.User = Depends(auth.get_current_admin)
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    
    user.status = status_update.status
    db.commit()
    db.refresh(user)
    return user


# --- STATIC FRONTEND (React SPA build servido en producción desde /app/frontend_dist) ---
FRONTEND_DIST_DIR = os.path.abspath(
    os.getenv("FRONTEND_DIST_DIR", os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
)

if os.path.isdir(FRONTEND_DIST_DIR):
    assets_dir = os.path.join(FRONTEND_DIST_DIR, "assets")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_react_spa(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("uploads/"):
            raise HTTPException(status_code=404, detail="Recurso no encontrado")
        requested_file = os.path.join(FRONTEND_DIST_DIR, full_path)
        if full_path and os.path.isfile(requested_file):
            return FileResponse(requested_file)
        return FileResponse(os.path.join(FRONTEND_DIST_DIR, "index.html"))
