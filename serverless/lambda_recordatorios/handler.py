import base64
import hashlib
import hmac
import json
import os
import time
import urllib.request
from datetime import datetime, timezone

import boto3

AWS_REGION = os.getenv("AWS_REGION", "mx-central-1")
AWS_SECRET_NAME = os.getenv("AWS_SECRET_NAME", "prestalab/prod/rds-credentials")
DDB_AUDIT_TABLE = os.getenv("DDB_AUDIT_TABLE", "ddb-prestalab-auditoria")
ALB_BASE_URL = os.getenv("ALB_BASE_URL", "").rstrip("/")
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@lab.edu")


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _get_jwt_secret() -> str:
    sm = boto3.client("secretsmanager", region_name=AWS_REGION)
    resp = sm.get_secret_value(SecretId=AWS_SECRET_NAME)
    secret = json.loads(resp["SecretString"])
    if secret.get("JWT_SECRET_KEY"):
        return str(secret["JWT_SECRET_KEY"])
    return hashlib.sha256(f"prestalab-jwt-{secret['password']}".encode("utf-8")).hexdigest()


def _sign_service_jwt(secret_key: str) -> str:
    header = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _b64url(
        json.dumps(
            {"sub": ADMIN_EMAIL, "role": "admin", "exp": int(time.time()) + 300},
            separators=(",", ":"),
        ).encode()
    )
    sig = hmac.new(secret_key.encode("utf-8"), f"{header}.{payload}".encode("ascii"), hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url(sig)}"


def lambda_handler(event, context):
    """
    Función AWS Lambda (lambda-prestalab-recordatorios) disparada por EventBridge.
    Obtiene el secreto firmado desde AWS Secrets Manager (cifrado con KMS),
    consulta los préstamos activos en la API de Presta-Lab (PostgreSQL 18.3 RDS)
    y registra alertas de vencimiento en Amazon DynamoDB (ddb-prestalab-auditoria).
    """
    now = datetime.now(timezone.utc)
    today_str = now.strftime("%Y-%m-%d")
    iso_ts = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    ttl_expiracion = int(time.time()) + (180 * 86400)

    token = _sign_service_jwt(_get_jwt_secret())
    req = urllib.request.Request(
        f"{ALB_BASE_URL}/api/loans",
        headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        loans = json.loads(resp.read().decode("utf-8"))

    dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
    table = dynamodb.Table(DDB_AUDIT_TABLE)

    alerts_created = 0
    checked_active = 0

    for loan in loans:
        if loan.get("status") != "APROBADO":
            continue
        checked_active += 1
        expected_date = str(loan.get("expected_return_date", ""))
        if expected_date and expected_date <= today_str:
            tipo_evento = "ALERTA_VENCIDO" if expected_date < today_str else "RECORDATORIO_HOY"
            student = loan.get("student") or {}
            equipment = loan.get("equipment") or {}
            table.put_item(
                Item={
                    "entidad_id": f"PRESTAMO#{loan['id']}",
                    "timestamp_evento": iso_ts,
                    "fecha_dia": today_str,
                    "tipo_evento": tipo_evento,
                    "tipo_evento_ts": f"{tipo_evento}#{iso_ts}",
                    "actor_email": "SYSTEM_LAMBDA",
                    "canal_notificacion": "PENDIENTE_SES",
                    "detalle_json": json.dumps(
                        {
                            "matricula": student.get("student_id_number"),
                            "estudiante": student.get("full_name"),
                            "correo": student.get("email"),
                            "equipo": equipment.get("name"),
                            "codigo_serie": equipment.get("serial_number"),
                            "fecha_limite": expected_date,
                        },
                        ensure_ascii=False,
                    ),
                    "ttl_expiracion": ttl_expiracion,
                }
            )
            alerts_created += 1

    return {
        "statusCode": 200,
        "body": json.dumps(
            {
                "fecha_revision": today_str,
                "prestamos_activos_revisados": checked_active,
                "alertas_registradas": alerts_created,
            },
            ensure_ascii=False,
        ),
    }
