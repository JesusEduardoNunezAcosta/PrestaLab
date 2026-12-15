from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator
from . import models


def _validate_safe_photo_url(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if ".." in cleaned:
        raise ValueError("La URL de fotografía contiene una ruta no permitida.")
    if cleaned.startswith("/uploads/") or cleaned.startswith("/media/") or cleaned.startswith("https://"):
        return cleaned
    raise ValueError("La URL de fotografía debe comenzar con '/uploads/', '/media/' o 'https://'.")


# --- Career Schema ---
class CareerResponse(BaseModel):
    id: int
    slug: str
    name: str
    short_name: str
    code: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


# --- Auth Schemas ---
class Token(BaseModel):
    access_token: str
    token_type: str
    user_id: int
    full_name: str
    email: str
    role: str
    status: str
    suspension_reason: Optional[str] = None
    career_id: Optional[int] = None
    career_slug: Optional[str] = None
    career_name: Optional[str] = None
    career_short_name: Optional[str] = None
    career_code: Optional[str] = None


class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None


class DemoLoginRequest(BaseModel):
    role: Literal["admin", "student"]
    career_slug: Optional[str] = Field(default="software", max_length=64)


class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=72)
    student_id_number: Optional[str] = Field(default=None, max_length=40)
    phone: Optional[str] = Field(default=None, max_length=30)
    career_id: int = Field(..., ge=1)


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    status: str
    suspension_reason: Optional[str] = None
    student_id_number: Optional[str] = None
    phone: Optional[str] = None
    career_id: Optional[int] = None
    career: Optional[CareerResponse] = None
    created_at: datetime

    class Config:
        from_attributes = True


class UserStatusUpdate(BaseModel):
    status: models.UserStatus
    suspension_reason: Optional[str] = Field(default=None, max_length=500)


# --- Equipment Schemas ---
class EquipmentBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    category: str = Field(..., min_length=2, max_length=100)
    serial_number: Optional[str] = Field(default=None, max_length=80)
    location: str = Field(..., min_length=2, max_length=160)
    total_quantity: int = Field(..., ge=1)
    available_quantity: int = Field(..., ge=0)
    status: models.EquipmentStatus = models.EquipmentStatus.AVAILABLE
    description: str = Field(..., min_length=1, max_length=2000)
    specifications: Optional[str] = Field(default=None, max_length=2000)
    initial_photo_url: Optional[str] = None


class EquipmentCreate(EquipmentBase):
    @field_validator("initial_photo_url")
    @classmethod
    def check_initial_photo_url(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_photo_url(v)


class EquipmentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    category: Optional[str] = Field(default=None, min_length=2, max_length=100)
    serial_number: Optional[str] = Field(default=None, max_length=80)
    location: Optional[str] = Field(default=None, min_length=2, max_length=160)
    total_quantity: Optional[int] = Field(default=None, ge=1)
    available_quantity: Optional[int] = Field(default=None, ge=0)
    status: Optional[models.EquipmentStatus] = None
    description: Optional[str] = Field(default=None, min_length=1, max_length=2000)
    specifications: Optional[str] = Field(default=None, max_length=2000)
    initial_photo_url: Optional[str] = None

    @field_validator("initial_photo_url")
    @classmethod
    def check_initial_photo_url(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_photo_url(v)


class EquipmentResponse(BaseModel):
    id: int
    name: str
    category: str
    serial_number: Optional[str] = None
    location: str
    total_quantity: int
    available_quantity: int
    status: str
    description: str
    specifications: Optional[str] = None
    initial_photo_url: Optional[str] = None
    career_id: Optional[int] = None
    career: Optional[CareerResponse] = None
    created_at: datetime

    class Config:
        from_attributes = True


# --- Loan Schemas ---
class LoanCreate(BaseModel):
    equipment_id: int = Field(..., ge=1)
    quantity: int = Field(default=1, ge=1, le=100)
    start_date: Optional[str] = Field(default=None, min_length=8, max_length=32)
    expected_return_date: str = Field(..., min_length=8, max_length=32)
    request_reason: Optional[str] = Field(default=None, max_length=1000)


class PickupConfirmRequest(BaseModel):
    admin_notes: Optional[str] = Field(default=None, max_length=1000)
    checkout_photo_url: Optional[str] = None
    checkout_notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("checkout_photo_url")
    @classmethod
    def check_checkout_photo_url(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_photo_url(v)


class PickupSettingsResponse(BaseModel):
    qr_expire_minutes: int
    max_active_qr_per_student: int


class PickupSettingsUpdate(BaseModel):
    qr_expire_minutes: int = Field(..., ge=1, le=240)


class LoanStatusUpdate(BaseModel):
    status: models.LoanStatus
    admin_notes: Optional[str] = Field(default=None, max_length=1000)
    checkout_photo_url: Optional[str] = None
    checkout_notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("checkout_photo_url")
    @classmethod
    def check_checkout_photo_url(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_photo_url(v)


class LoanReturnProcess(BaseModel):
    return_photo_url: Optional[str] = None
    return_rating: int = Field(..., ge=1, le=5)
    return_comments: str = Field(..., min_length=1, max_length=1000)
    admin_notes: Optional[str] = Field(default=None, max_length=1000)
    update_student_status: Optional[models.UserStatus] = None
    suspension_reason: Optional[str] = Field(default=None, max_length=500)

    @field_validator("return_photo_url")
    @classmethod
    def check_return_photo_url(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_photo_url(v)


class LoanResponse(BaseModel):
    id: int
    student_id: int
    equipment_id: int
    quantity: int
    status: str
    request_date: datetime
    start_date: str
    expected_return_date: str
    actual_return_date: Optional[datetime] = None
    pickup_code: Optional[str] = None
    qr_expires_at: Optional[datetime] = None
    pickup_verified_at: Optional[datetime] = None
    stock_reserved: int = 0
    request_reason: Optional[str] = None
    admin_notes: Optional[str] = None
    checkout_photo_url: Optional[str] = None
    checkout_notes: Optional[str] = None
    return_photo_url: Optional[str] = None
    return_rating: Optional[int] = None
    return_comments: Optional[str] = None

    student: UserResponse
    equipment: EquipmentResponse

    class Config:
        from_attributes = True


class ActivityLogResponse(BaseModel):
    id: int
    timestamp: datetime
    event_type: str
    title: str
    detail: str
    actor_name: str
    actor_role: str
    loan_id: Optional[int] = None
    equipment_id: Optional[int] = None
    career_id: Optional[int] = None

    class Config:
        from_attributes = True
