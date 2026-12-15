import os
import sys
from dotenv import load_dotenv

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(ROOT_DIR)
load_dotenv(os.path.join(ROOT_DIR, ".env"))
load_dotenv()

from backend import database, models, auth

def seed_database():
    models.Base.metadata.create_all(bind=database.engine)
    db = database.SessionLocal()

    demo_mode = os.environ.get("DEMO_MODE", "false").strip().lower() == "true"
    admin_password = os.environ.get("INITIAL_ADMIN_PASSWORD", "").strip()
    student_password = os.environ.get("INITIAL_STUDENT_PASSWORD", "").strip()

    if not admin_password and demo_mode:
        admin_password = "admin123"
    if not student_password and demo_mode:
        student_password = "estudiante123"

    # Check if admin already exists
    admin = db.query(models.User).filter(models.User.email == "admin@lab.edu").first()
    if not admin:
        if not admin_password:
            raise RuntimeError(
                "Define INITIAL_ADMIN_PASSWORD en el entorno o activa DEMO_MODE=true para sembrar el administrador inicial."
            )
        admin_user = models.User(
            full_name="Dra. Elena Rostova (Administradora)",
            email="admin@lab.edu",
            hashed_password=auth.get_password_hash(admin_password),
            role=models.UserRole.ADMIN.value,
            status=models.UserStatus.ACTIVE.value,
            phone="+52 555 123 4567"
        )
        db.add(admin_user)
        print("Creado usuario Administrador: admin@lab.edu")

    # Check if sample student exists
    student = db.query(models.User).filter(models.User.email == "estudiante@lab.edu").first()
    if not student and student_password:
        student_user = models.User(
            full_name="Carlos Mendoza",
            email="estudiante@lab.edu",
            hashed_password=auth.get_password_hash(student_password),
            role=models.UserRole.STUDENT.value,
            status=models.UserStatus.ACTIVE.value,
            student_id_number="A01708892",
            phone="+52 555 987 6543"
        )
        db.add(student_user)
        print("Creado usuario Estudiante: estudiante@lab.edu")

    db.commit()

    # Initial Equipment Seed Data
    sample_equipments = [
        {
            "name": "Osciloscopio Digital Tektronix TBS1052B",
            "category": "Electrónica y Mediciones",
            "serial_number": "TEK-2024-8839",
            "location": "Mesa de Pruebas A-1",
            "total_quantity": 4,
            "available_quantity": 4,
            "status": "Disponible",
            "description": "Osciloscopio de 2 canales, 50 MHz de ancho de banda y velocidad de muestreo de 1.0 GS/s. Pantalla TFT a color de 7 pulgadas.",
            "specifications": "Ancho de banda: 50 MHz | Canales: 2 | Muestreo: 1.0 GS/s | Pantalla: 7\" WVGA | Puerto USB frontal para exportación de señales.",
            "initial_photo_url": "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80"
        },
        {
            "name": "Microscopio Binocular Motic B1-220ASC",
            "category": "Biología y Microscopía",
            "serial_number": "MOTIC-BIO-552",
            "location": "Gabinete B-04",
            "total_quantity": 6,
            "available_quantity": 6,
            "status": "Disponible",
            "description": "Microscopio óptico profesional con cabezal binocular inclinado a 45º y giratorio 360º. Objetivos acromáticos super contrastados.",
            "specifications": "Aumento: 40x - 1000x | Iluminación: LED de alta intensidad regulable | Platina mecánica de doble capa | Condensador Abbe N.A. 1.25.",
            "initial_photo_url": "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80"
        },
        {
            "name": "Multímetro Digital de Precisión Fluke 87V",
            "category": "Electrónica y Mediciones",
            "serial_number": "FLK-87V-9011",
            "location": "Estantería C-02",
            "total_quantity": 10,
            "available_quantity": 10,
            "status": "Disponible",
            "description": "Multímetro industrial TRMS de gran precisión con función de temperatura incorporada y filtro de paso bajo para medidas exactas de frecuencia.",
            "specifications": "Voltaje AC/DC: 1000V | Corriente AC/DC: 10A | Pantalla: 20,000 cuentas con retroiluminación | Certificación de seguridad CAT IV 600V.",
            "initial_photo_url": "https://images.unsplash.com/photo-1603732551681-2e91159b9dc2?auto=format&fit=crop&w=800&q=80"
        },
        {
            "name": "Centrífuga de Mesa Refrigerada Eppendorf 5424 R",
            "category": "Química y Biotecnología",
            "serial_number": "EPP-5424R-312",
            "location": "Laboratorio de Química Limpia L-2",
            "total_quantity": 2,
            "available_quantity": 2,
            "status": "Disponible",
            "description": "Microcentrífuga refrigerada estándar para muestras biológicas. Control de temperatura preciso de -11 °C a +40 °C.",
            "specifications": "Capacidad máxima: 24 x 1.5/2.0 mL | RCF Máx.: 21,130 x g | Rango Temp.: -11 °C a 40 °C | Cierre suave por un dedo.",
            "initial_photo_url": "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80"
        }
    ]

    for eq in sample_equipments:
        existing = db.query(models.Equipment).filter(models.Equipment.name == eq["name"]).first()
        if not existing:
            new_eq = models.Equipment(**eq)
            db.add(new_eq)
            print(f"Agregado equipo de ejemplo: {eq['name']}")

    db.commit()
    db.close()
    print("Base de datos inicializada y poblada exitosamente.")

if __name__ == "__main__":
    seed_database()
