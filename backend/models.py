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

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default=UserRole.STUDENT.value)
    status = Column(String, default=UserStatus.ACTIVE.value)
    student_id_number = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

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
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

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
    
    # Return evidence and valuation
    return_photo_url = Column(String, nullable=True)
    return_rating = Column(Integer, nullable=True) # 1 to 5 stars
    return_comments = Column(Text, nullable=True)

    student = relationship("User", back_populates="loans")
    equipment = relationship("Equipment", back_populates="loans")
