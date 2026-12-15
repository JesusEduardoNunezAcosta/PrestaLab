from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime

# --- Auth Schemas ---
class Token(BaseModel):
    access_token: str
    token_type: str
    user_id: int
    full_name: str
    email: str
    role: str
    status: str

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None

class UserCreate(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    student_id_number: Optional[str] = None
    phone: Optional[str] = None

class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    status: str
    student_id_number: Optional[str] = None
    phone: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class UserStatusUpdate(BaseModel):
    status: str

# --- Equipment Schemas ---
class EquipmentBase(BaseModel):
    name: str
    category: str
    serial_number: Optional[str] = None
    location: str
    total_quantity: int
    available_quantity: int
    status: str = "Disponible"
    description: str
    specifications: Optional[str] = None
    initial_photo_url: Optional[str] = None

class EquipmentCreate(EquipmentBase):
    pass

class EquipmentUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    serial_number: Optional[str] = None
    location: Optional[str] = None
    total_quantity: Optional[int] = None
    available_quantity: Optional[int] = None
    status: Optional[str] = None
    description: Optional[str] = None
    specifications: Optional[str] = None
    initial_photo_url: Optional[str] = None

class EquipmentResponse(EquipmentBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# --- Loan Schemas ---
class LoanCreate(BaseModel):
    equipment_id: int
    quantity: int = 1
    start_date: str
    expected_return_date: str
    request_reason: Optional[str] = None

class LoanStatusUpdate(BaseModel):
    status: str
    admin_notes: Optional[str] = None

class LoanReturnProcess(BaseModel):
    return_photo_url: Optional[str] = None
    return_rating: int # 1 to 5
    return_comments: str
    admin_notes: Optional[str] = None
    update_student_status: Optional[str] = None # e.g. "blocked" if bad return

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
    request_reason: Optional[str] = None
    admin_notes: Optional[str] = None
    return_photo_url: Optional[str] = None
    return_rating: Optional[int] = None
    return_comments: Optional[str] = None
    
    student: UserResponse
    equipment: EquipmentResponse

    class Config:
        from_attributes = True
