import json
import logging
import os
import time
from datetime import datetime, timezone
from functools import lru_cache
from typing import Any, Dict, Optional
from urllib.parse import quote_plus

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

logger = logging.getLogger("prestalab.aws")

AWS_REGION = os.getenv("AWS_REGION", "mx-central-1")
AWS_SECRET_NAME = (os.getenv("AWS_SECRET_NAME") or os.getenv("SECRET_NAME") or "").strip()
DDB_AUDIT_TABLE = os.getenv("DDB_AUDIT_TABLE", "").strip()
S3_BUCKET_NAME = os.getenv("S3_BUCKET_NAME", "").strip()
S3_PUBLIC_BASE_URL = os.getenv("S3_PUBLIC_BASE_URL", "").strip()


def _get_boto3():
    try:
        import boto3  # type: ignore
        return boto3
    except ImportError:
        return None


@lru_cache(maxsize=1)
def load_aws_secret() -> Dict[str, Any]:
    """
    Lee el secreto JSON desde AWS Secrets Manager (ej. prestalab/prod/rds-credentials)
    cuando AWS_SECRET_NAME o SECRET_NAME está definida.
    """
    if not AWS_SECRET_NAME:
        return {}

    boto3 = _get_boto3()
    if boto3 is None:
        logger.warning("boto3 no está instalado; omitiendo Secrets Manager.")
        return {}

    try:
        client = boto3.client("secretsmanager", region_name=AWS_REGION)
        response = client.get_secret_value(SecretId=AWS_SECRET_NAME)
        secret_str = response.get("SecretString")
        if secret_str:
            return json.loads(secret_str)
    except Exception as exc:
        logger.error("No se pudo leer el secreto '%s' desde Secrets Manager: %s", AWS_SECRET_NAME, exc)
    return {}


def get_database_url() -> str:
    """
    Resuelve la cadena de conexión a base de datos en orden de prioridad:
    1. AWS Secrets Manager (DATABASE_URL o host/username/password/dbname)
    2. Variable de entorno DATABASE_URL
    3. SQLite local para desarrollo plug-and-play
    """
    secret = load_aws_secret()
    if secret.get("DATABASE_URL"):
        return str(secret["DATABASE_URL"])

    user = secret.get("username") or secret.get("user")
    password = secret.get("password")
    host = secret.get("host") or os.getenv("DB_HOST", "").strip()
    if user and password and host:
        port = secret.get("port", 5432)
        dbname = secret.get("dbname") or secret.get("database") or os.getenv("DB_NAME", "postgres")
        return (
            f"postgresql://{quote_plus(str(user))}:{quote_plus(str(password))}"
            f"@{host}:{port}/{dbname}"
        )

    env_url = os.getenv("DATABASE_URL", "").strip()
    if env_url:
        # Render y otros PaaS a veces entregan postgres:// que SQLAlchemy 2 rechaza
        if env_url.startswith("postgres://"):
            env_url = env_url.replace("postgres://", "postgresql://", 1)
        return env_url

    return "sqlite:///./lab_loans.db"


def get_jwt_secret() -> str:
    """
    Obtiene la clave de firma JWT desde AWS Secrets Manager o variable de entorno.
    """
    secret = load_aws_secret()
    if secret.get("JWT_SECRET_KEY"):
        return str(secret["JWT_SECRET_KEY"])

    env_secret = os.getenv("JWT_SECRET_KEY", "").strip()
    if env_secret:
        return env_secret

    if secret.get("password"):
        # Deriva una clave consistente a partir del secreto administrado si no se definió JWT_SECRET_KEY aparte
        import hashlib
        return hashlib.sha256(f"prestalab-jwt-{secret['password']}".encode("utf-8")).hexdigest()

    logger.warning(
        "JWT_SECRET_KEY no configurada en Secrets Manager ni entorno; "
        "usando clave efímera exclusiva para desarrollo local."
    )
    return "dev-only-insecure-change-in-secrets-manager"


def log_audit_event(
    entidad_id: str,
    tipo_evento: str,
    actor_email: str,
    detalle: Dict[str, Any],
    canal_notificacion: str = "SISTEMA",
    ttl_days: int = 180,
) -> bool:
    """
    Registra un evento inmutable en Amazon DynamoDB (ddb-prestalab-auditoria).
    """
    if not DDB_AUDIT_TABLE:
        return False

    boto3 = _get_boto3()
    if boto3 is None:
        return False

    now = datetime.now(timezone.utc)
    iso_ts = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    fecha_dia = now.strftime("%Y-%m-%d")
    ttl_expiracion = int(time.time()) + (ttl_days * 86400)

    item = {
        "entidad_id": entidad_id,
        "timestamp_evento": iso_ts,
        "fecha_dia": fecha_dia,
        "tipo_evento": tipo_evento,
        "tipo_evento_ts": f"{tipo_evento}#{iso_ts}",
        "actor_email": actor_email,
        "canal_notificacion": canal_notificacion,
        "detalle_json": json.dumps(detalle, ensure_ascii=False, default=str),
        "ttl_expiracion": ttl_expiracion,
    }

    try:
        dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
        table = dynamodb.Table(DDB_AUDIT_TABLE)
        table.put_item(Item=item)
        return True
    except Exception as exc:
        logger.error("Error registrando evento en DynamoDB (%s): %s", DDB_AUDIT_TABLE, exc)
        return False


def upload_evidence_to_s3(file_bytes: bytes, filename: str, content_type: Optional[str] = None) -> Optional[str]:
    """
    Sube una imagen o documento de evidencia a Amazon S3 (prestalab-equipo-noble-5554).
    """
    if not S3_BUCKET_NAME:
        return None

    boto3 = _get_boto3()
    if boto3 is None:
        return None

    object_key = f"evidencias/{filename}"
    try:
        s3 = boto3.client("s3", region_name=AWS_REGION)
        extra_args: Dict[str, Any] = {}
        if content_type:
            extra_args["ContentType"] = content_type

        s3.put_object(
            Bucket=S3_BUCKET_NAME,
            Key=object_key,
            Body=file_bytes,
            **extra_args,
        )

        if S3_PUBLIC_BASE_URL:
            return f"{S3_PUBLIC_BASE_URL.rstrip('/')}/{object_key}"

        return s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": S3_BUCKET_NAME, "Key": object_key},
            ExpiresIn=3600 * 24 * 7,
        )
    except Exception as exc:
        logger.error("Error subiendo evidencia a S3 (%s): %s", S3_BUCKET_NAME, exc)
        return None
