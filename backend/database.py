import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

_RAW_DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./lab_loans.db").strip() or "sqlite:///./lab_loans.db"
if _RAW_DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = _RAW_DATABASE_URL.replace("postgres://", "postgresql://", 1)
else:
    DATABASE_URL = _RAW_DATABASE_URL

engine_kwargs = {"pool_pre_ping": True}
if DATABASE_URL.startswith("sqlite:///"):
    _db_path = DATABASE_URL.replace("sqlite:///", "", 1)
    _db_dir = os.path.dirname(os.path.abspath(_db_path))
    if _db_dir:
        os.makedirs(_db_dir, exist_ok=True)
    engine_kwargs["connect_args"] = {"check_same_thread": False}
elif DATABASE_URL.startswith("sqlite:"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(DATABASE_URL, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
