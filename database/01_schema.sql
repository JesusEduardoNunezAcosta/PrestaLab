-- Presta-Lab: Esquema relacional en PostgreSQL 15 (Amazon RDS rds-prestalab-pg15)
-- Sincronizado con los modelos SQLAlchemy en backend/models.py

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    hashed_password TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'student'
        CHECK (role IN ('admin', 'student')),
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'blocked')),
    student_id_number VARCHAR(30),
    phone VARCHAR(30),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(80) NOT NULL,
    serial_number VARCHAR(60),
    location VARCHAR(120) NOT NULL,
    total_quantity INTEGER NOT NULL DEFAULT 1 CHECK (total_quantity >= 0),
    available_quantity INTEGER NOT NULL DEFAULT 1 CHECK (available_quantity >= 0 AND available_quantity <= total_quantity),
    status VARCHAR(30) NOT NULL DEFAULT 'Disponible'
        CHECK (status IN ('Disponible', 'En mantenimiento', 'Agotado')),
    description TEXT NOT NULL,
    specifications TEXT,
    initial_photo_url TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS loans (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (status IN ('PENDIENTE', 'APROBADO', 'RECHAZADO', 'DEVUELTO')),
    request_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    start_date VARCHAR(20) NOT NULL,
    expected_return_date VARCHAR(20) NOT NULL,
    actual_return_date TIMESTAMP,
    request_reason TEXT,
    admin_notes TEXT,
    return_photo_url TEXT,
    return_rating INTEGER CHECK (return_rating IS NULL OR (return_rating >= 1 AND return_rating <= 5)),
    return_comments TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_loans_student_id ON loans(student_id);
CREATE INDEX IF NOT EXISTS idx_loans_equipment_id ON loans(equipment_id);
CREATE INDEX IF NOT EXISTS idx_loans_status_expected ON loans(status, expected_return_date);
