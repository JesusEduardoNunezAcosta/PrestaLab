import requests
import json

BASE_URL = "http://localhost:8000/api"

def test_full_workflow():
    session = requests.Session()

    print("1. Iniciando sesión como Administrador...")
    res = session.post(f"{BASE_URL}/auth/login", data={"username": "admin@lab.edu", "password": "admin123"})
    assert res.status_code == 200, f"Error login admin: {res.text}"
    admin_token = res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    print("✓ Admin autenticado exitosamente.")

    print("2. Creando un nuevo equipo de prueba...")
    eq_payload = {
        "name": "Espectrofotómetro UV-Vis GenSys 10S",
        "category": "Química y Análisis",
        "serial_number": "UV-VIS-2025-X",
        "location": "Laboratorio 3B",
        "total_quantity": 3,
        "available_quantity": 3,
        "status": "Disponible",
        "description": "Espectrofotómetro de doble haz para análisis cuantitativo.",
        "specifications": "Rango 190-1100 nm, Ancho de banda 1.8 nm.",
        "initial_photo_url": "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80"
    }
    res = session.post(f"{BASE_URL}/equipment", json=eq_payload, headers=admin_headers)
    assert res.status_code == 201, f"Error crear equipo: {res.text}"
    eq_data = res.json()
    eq_id = eq_data["id"]
    print(f"✓ Equipo creado id={eq_id}: {eq_data['name']}")

    print("3. Registrando nuevo estudiante...")
    student_payload = {
        "full_name": "María Rodríguez",
        "email": "maria.estudiante@lab.edu",
        "password": "password123",
        "student_id_number": "A00998877",
        "phone": "+52 555 333 4444"
    }
    res = session.post(f"{BASE_URL}/auth/register", json=student_payload)
    assert res.status_code == 201, f"Error registro estudiante: {res.text}"
    print("✓ Estudiante registrada.")

    print("4. Iniciando sesión como estudiante...")
    res = session.post(f"{BASE_URL}/auth/login", data={"username": "maria.estudiante@lab.edu", "password": "password123"})
    assert res.status_code == 200, f"Error login estudiante: {res.text}"
    student_token = res.json()["access_token"]
    student_headers = {"Authorization": f"Bearer {student_token}"}
    print("✓ Estudiante autenticada exitosamente.")

    print("5. Solicitando préstamo del equipo...")
    loan_payload = {
        "equipment_id": eq_id,
        "quantity": 1,
        "start_date": "2025-10-15",
        "expected_return_date": "2025-10-22",
        "request_reason": "Práctica de Espectroscopía UV"
    }
    res = session.post(f"{BASE_URL}/loans", json=loan_payload, headers=student_headers)
    assert res.status_code == 201, f"Error solicitar préstamo: {res.text}"
    loan_data = res.json()
    loan_id = loan_data["id"]
    print(f"✓ Préstamo solicitado id={loan_id}, Estado: {loan_data['status']}")

    print("6. Aprobar préstamo como Admin...")
    res = session.put(f"{BASE_URL}/loans/{loan_id}/status", json={"status": "APROBADO", "admin_notes": "Aprobado para práctica de química"}, headers=admin_headers)
    assert res.status_code == 200, f"Error aprobar préstamo: {res.text}"
    print("✓ Préstamo APROBADO.")

    print("7. Verificar reducción de cantidad disponible en catálogo...")
    res = session.get(f"{BASE_URL}/equipment/{eq_id}")
    assert res.json()["available_quantity"] == 2, f"Disponibilidad incorrecta: {res.json()['available_quantity']}"
    print("✓ Disponibilidad actualizada a 2.")

    print("8. Registrar devolución del préstamo con fotos de evidencia y calificación de entrega...")
    return_payload = {
        "return_photo_url": "/uploads/evidencia_ejemplo.jpg",
        "return_rating": 5,
        "return_comments": "Equipo entregado en perfecto estado, limpio y con todos sus accesorios.",
        "admin_notes": "Devolución registrada en tiempo y forma."
    }
    res = session.put(f"{BASE_URL}/loans/{loan_id}/return", json=return_payload, headers=admin_headers)
    assert res.status_code == 200, f"Error registrar devolución: {res.text}"
    print("✓ Devolución procesada con éxito con calificación 5 estrellas.")

    print("9. Verificar restauración de cantidad disponible en equipo...")
    res = session.get(f"{BASE_URL}/equipment/{eq_id}")
    assert res.json()["available_quantity"] == 3, f"Disponibilidad incorrecta: {res.json()['available_quantity']}"
    print("✓ Disponibilidad restaurada a 3.")

    print("\n¡TODAS LAS PRUEBAS DE INTEGRACIÓN PASARON SATISFACTORIAMENTE! 🎉")

if __name__ == "__main__":
    test_full_workflow()
