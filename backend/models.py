from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
import datetime
import enum
from .database import Base

class UserRole(str, enum.Enum):
    ADMIN = "admin"
    STUDENT = "student"

class UserStatus(str, enum.Enum):
    ACTIVE = "active"
    BLOCKED = "blocked"

class EquipmentStatus(str, enum.Enum):
    AVAILABLE = "Disponible"
    MAINTENANCE = "En mantenimiento"
    OUT_OF_STOCK = "Agotado"

class LoanStatus(str, enum.Enum):
    PENDING = "PENDIENTE"
    APPROVED = "APROBADO"
    REJECTED = "RECHAZADO"
    RETURNED = "DEVUELTO"
    CANCELLED = "CANCELADO"
    EXPIRED = "EXPIRADO"

class Career(Base):
    __tablename__ = "careers"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, unique=True, nullable=False)
    short_name = Column(String, nullable=False)
    code = Column(String, nullable=False)
    description = Column(Text, nullable=True)

    users = relationship("User", back_populates="career")
    equipment = relationship("Equipment", back_populates="career")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default=UserRole.STUDENT.value)
    status = Column(String, default=UserStatus.ACTIVE.value)
    suspension_reason = Column(Text, nullable=True)
    student_id_number = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    career_id = Column(Integer, ForeignKey("careers.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    career = relationship("Career", back_populates="users")
    loans = relationship("Loan", back_populates="student")

class Equipment(Base):
    __tablename__ = "equipment"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False)
    serial_number = Column(String, nullable=True)
    location = Column(String, nullable=False)
    total_quantity = Column(Integer, default=1)
    available_quantity = Column(Integer, default=1)
    status = Column(String, default=EquipmentStatus.AVAILABLE.value)
    description = Column(Text, nullable=False)
    specifications = Column(Text, nullable=True)
    initial_photo_url = Column(String, nullable=True)
    career_id = Column(Integer, ForeignKey("careers.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    career = relationship("Career", back_populates="equipment")
    loans = relationship("Loan", back_populates="equipment")

class Loan(Base):
    __tablename__ = "loans"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    equipment_id = Column(Integer, ForeignKey("equipment.id"), nullable=False)
    quantity = Column(Integer, default=1)
    status = Column(String, default=LoanStatus.PENDING.value)
    request_date = Column(DateTime, default=datetime.datetime.utcnow)
    start_date = Column(String, nullable=False) # e.g. YYYY-MM-DD
    expected_return_date = Column(String, nullable=False) # e.g. YYYY-MM-DD
    actual_return_date = Column(DateTime, nullable=True)
    request_reason = Column(Text, nullable=True)
    admin_notes = Column(Text, nullable=True)
    
    # QR Pickup reservation & verification
    pickup_code = Column(String, unique=True, index=True, nullable=True)
    qr_expires_at = Column(DateTime, nullable=True)
    stock_reserved = Column(Integer, default=0, nullable=False)
    pickup_verified_at = Column(DateTime, nullable=True)

    # Checkout & Return evidence and valuation
    checkout_photo_url = Column(String, nullable=True)
    checkout_notes = Column(Text, nullable=True)
    return_photo_url = Column(String, nullable=True)
    return_rating = Column(Integer, nullable=True) # 1 to 5 stars
    return_comments = Column(Text, nullable=True)

    student = relationship("User", back_populates="loans")
    equipment = relationship("Equipment", back_populates="loans")

class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    event_type = Column(String, nullable=False)
    title = Column(String, nullable=False)
    detail = Column(Text, nullable=False)
    actor_name = Column(String, nullable=False)
    actor_role = Column(String, nullable=False)
    loan_id = Column(Integer, nullable=True)
    equipment_id = Column(Integer, nullable=True)
    target_user_id = Column(Integer, nullable=True)
    career_id = Column(Integer, ForeignKey("careers.id"), nullable=True, index=True)

    career = relationship("Career")


class SystemSetting(Base):
    __tablename__ = "system_settings"

    key = Column(String, primary_key=True, index=True)
    value = Column(String, nullable=False)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
