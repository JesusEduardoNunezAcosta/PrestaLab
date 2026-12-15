-- Datos de ejemplo sin credenciales ni información real de producción
-- Para crear los usuarios iniciales con hash bcrypt válido ejecute: python backend/seed.py

-- Consulta de verificación de préstamos activos o pendientes (Apartado 5.3 del Entregable E2)
SELECT l.id AS id_prestamo,
       u.student_id_number AS matricula,
       u.full_name AS solicitante,
       e.location AS laboratorio_ubicacion,
       e.serial_number AS codigo_serie,
       e.name AS equipo,
       l.quantity AS cantidad,
       l.expected_return_date AS fecha_limite,
       l.status AS estatus
FROM loans l
INNER JOIN users u ON l.student_id = u.id
INNER JOIN equipment e ON l.equipment_id = e.id
WHERE l.status IN ('PENDIENTE', 'APROBADO')
ORDER BY l.expected_return_date ASC;
