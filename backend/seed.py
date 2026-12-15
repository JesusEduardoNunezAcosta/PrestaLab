import os
import sys
from dotenv import load_dotenv

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(ROOT_DIR)
load_dotenv(os.path.join(ROOT_DIR, ".env"))
load_dotenv()

from backend import auth, database, models

CAREERS_DATA = [
    {
        "slug": "software",
        "name": "Ingeniería de Software",
        "short_name": "Software",
        "code": "ISW",
        "description": "Proyectores, conectividad, microcontroladores IoT, cómputo embebido y redes.",
    },
    {
        "slug": "electronica",
        "name": "Ingeniería Electrónica",
        "short_name": "Electrónica",
        "code": "IEL",
        "description": "Instrumentación de banco, osciloscopios, multímetros, potencia y soldadura.",
    },
    {
        "slug": "quimica",
        "name": "Química y Biotecnología",
        "short_name": "Química",
        "code": "QBT",
        "description": "Centrifugación, pesaje analítico, espectrofotometría UV-Vis y preparación de muestras.",
    },
    {
        "slug": "medicina",
        "name": "Medicina y Biología",
        "short_name": "Medicina",
        "code": "MED",
        "description": "Microscopía clínica, manejo de muestras, diagnóstico y simulación anatómica.",
    },
    {
        "slug": "audiovisual",
        "name": "Producción Audiovisual y Diseño",
        "short_name": "Audiovisual",
        "code": "PAD",
        "description": "Cámaras DSLR, estabilización, audio de estudio y digitalización gráfica.",
    },
]

DEMO_USERS_DATA = [
    # Software (preserva cuentas principales admin@lab.edu / estudiante@lab.edu)
    {
        "career_slug": "software",
        "full_name": "Ing. Marco Antonio Ríos (Admin Software)",
        "email": "admin@lab.edu",
        "role": models.UserRole.ADMIN.value,
        "student_id_number": None,
        "phone": "+52 555 123 4567",
    },
    {
        "career_slug": "software",
        "full_name": "Carlos Mendoza",
        "email": "estudiante@lab.edu",
        "role": models.UserRole.STUDENT.value,
        "student_id_number": "A01708892",
        "phone": "+52 555 987 6543",
    },
    # Electrónica
    {
        "career_slug": "electronica",
        "full_name": "Dr. Héctor Morales Vega (Admin Electrónica)",
        "email": "admin.electronica@lab.edu",
        "role": models.UserRole.ADMIN.value,
        "student_id_number": None,
        "phone": "+52 555 210 3401",
    },
    {
        "career_slug": "electronica",
        "full_name": "Sofía Ramírez Delgado",
        "email": "estudiante.electronica@lab.edu",
        "role": models.UserRole.STUDENT.value,
        "student_id_number": "A01712041",
        "phone": "+52 555 210 8820",
    },
    # Química
    {
        "career_slug": "quimica",
        "full_name": "Dra. Elena Rostova (Admin Química)",
        "email": "admin.quimica@lab.edu",
        "role": models.UserRole.ADMIN.value,
        "student_id_number": None,
        "phone": "+52 555 314 1592",
    },
    {
        "career_slug": "quimica",
        "full_name": "Valeria Castro Mendoza",
        "email": "estudiante.quimica@lab.edu",
        "role": models.UserRole.STUDENT.value,
        "student_id_number": "A01709318",
        "phone": "+52 555 314 7741",
    },
    # Medicina
    {
        "career_slug": "medicina",
        "full_name": "Dr. Alejandro Fuentes Silva (Admin Medicina)",
        "email": "admin.medicina@lab.edu",
        "role": models.UserRole.ADMIN.value,
        "student_id_number": None,
        "phone": "+52 555 418 9023",
    },
    {
        "career_slug": "medicina",
        "full_name": "Diego Navarro López",
        "email": "estudiante.medicina@lab.edu",
        "role": models.UserRole.STUDENT.value,
        "student_id_number": "A01711054",
        "phone": "+52 555 418 6610",
    },
    # Audiovisual
    {
        "career_slug": "audiovisual",
        "full_name": "Lic. Mariana Torres Aguilar (Admin Audiovisual)",
        "email": "admin.audiovisual@lab.edu",
        "role": models.UserRole.ADMIN.value,
        "student_id_number": None,
        "phone": "+52 555 529 3304",
    },
    {
        "career_slug": "audiovisual",
        "full_name": "Andrés Beltrán Ortiz",
        "email": "estudiante.audiovisual@lab.edu",
        "role": models.UserRole.STUDENT.value,
        "student_id_number": "A01715402",
        "phone": "+52 555 529 9102",
    },
]

SAMPLE_EQUIPMENTS = [
    # --- 1. Ingeniería de Software (6) ---
    {
        "career_slug": "software",
        "name": "Proyector Multimedia Optoma HD (3600 Lúmenes)",
        "category": "Proyección y Audiovisual",
        "serial_number": "OPT-HD-2025",
        "location": "Centro de Cómputo · Gabinete S-01",
        "total_quantity": 5,
        "available_quantity": 5,
        "status": "Disponible",
        "description": "Proyector de alta luminosidad para exposiciones de ingeniería, revisiones de arquitectura de software y defensa de proyectos en aula.",
        "specifications": "Luminosidad: 3600 lúmenes | Entradas: HDMI, VGA, Audio 3.5 mm | Resolución nativa: XGA/HD | Zoom manual: 1.1x.",
        "initial_photo_url": "/media/equipment/proyector-epson.jpg",
    },
    {
        "career_slug": "software",
        "name": "Cable HDMI 2.1 Ultra High Speed 4K (3 m)",
        "category": "Conectividad y Accesorios",
        "serial_number": "HDMI-4K-301",
        "location": "Centro de Cómputo · Cajón C-04",
        "total_quantity": 18,
        "available_quantity": 18,
        "status": "Disponible",
        "description": "Cable HDMI trenzado de 3 metros con conectores dorados para enlazar laptops a proyectores, monitores 4K y pantallas de laboratorio.",
        "specifications": "Longitud: 3 metros | Estándar: HDMI 2.1 (48 Gbps) | Resolución soportada: 4K@120Hz / 8K@60Hz | Blindaje doble.",
        "initial_photo_url": "/media/equipment/cable-hdmi.jpg",
    },
    {
        "career_slug": "software",
        "name": "Kit de Desarrollo Arduino Uno R3",
        "category": "Microcontroladores e IoT",
        "serial_number": "ARD-UNO-R304",
        "location": "Laboratorio IoT · Estante S-03",
        "total_quantity": 15,
        "available_quantity": 15,
        "status": "Disponible",
        "description": "Placa microcontroladora ATmega328P con cable USB-B para prácticas de sistemas embebidos, sensores y automatización por software.",
        "specifications": "MCU: ATmega328P (16 MHz) | Pines E/S: 14 digitales, 6 analógicos | Alimentación: USB o 7–12V DC | Interfaz: USB-B.",
        "initial_photo_url": "/media/equipment/arduino-uno.jpg",
    },
    {
        "career_slug": "software",
        "name": "Raspberry Pi 4 Model B (8 GB RAM)",
        "category": "Cómputo Embebido",
        "serial_number": "RPI4-8G-112",
        "location": "Laboratorio IoT · Estante S-05",
        "total_quantity": 8,
        "available_quantity": 8,
        "status": "Disponible",
        "description": "Computadora de placa única ARM Cortex-A72 ideal para despliegues Linux, servidores locales, contenedores Docker y visión computacional.",
        "specifications": "CPU: Broadcom BCM2711 Quad-Core 1.5 GHz | RAM: 8 GB LPDDR4 | Red: Gigabit Ethernet + Wi-Fi AC | Video: Dual Micro-HDMI 4K.",
        "initial_photo_url": "/media/equipment/raspberry-pi.jpg",
    },
    {
        "career_slug": "software",
        "name": "Adaptador Hub USB-C Multipuerto (HDMI 4K)",
        "category": "Conectividad y Accesorios",
        "serial_number": "USBC-7IN1-208",
        "location": "Centro de Cómputo · Cajón C-06",
        "total_quantity": 12,
        "available_quantity": 12,
        "status": "Disponible",
        "description": "Concentrador USB-C multipuerto para conectar equipos Mac/PC sin puertos heredados a proyectores HDMI, USB-A y carga Power Delivery.",
        "specifications": "Entrada: USB-C | Salidas: HDMI 4K, USB 3.0, USB-C PD | Compatibilidad: macOS, Windows y Linux | Plug & Play.",
        "initial_photo_url": "/media/equipment/hub-usbc.jpg",
    },
    {
        "career_slug": "software",
        "name": "Switch de Red Gigabit Administrable 8 Puertos",
        "category": "Redes y Conectividad",
        "serial_number": "SW-GB8-415",
        "location": "Laboratorio de Redes · Rack R-02",
        "total_quantity": 6,
        "available_quantity": 6,
        "status": "Disponible",
        "description": "Switch Gigabit Ethernet de 8 puertos con soporte de VLANs para prácticas de redes de computadoras, topologías LAN y servidores.",
        "specifications": "Puertos: 8x RJ45 10/100/1000 Mbps | Capacidad: 16 Gbps | Gestión: Web Smart / VLAN 802.1Q | Chasis metálico sin ventilador.",
        "initial_photo_url": "/media/equipment/switch-gigabit.jpg",
    },

    # --- 2. Ingeniería Electrónica (5) ---
    {
        "career_slug": "electronica",
        "name": "Osciloscopio Digital Tektronix TBS1052B",
        "category": "Instrumentación y Medición",
        "serial_number": "TEK-2024-8839",
        "location": "Laboratorio de Electrónica · Mesa A-1",
        "total_quantity": 4,
        "available_quantity": 4,
        "status": "Disponible",
        "description": "Osciloscopio de almacenamiento digital de 2 canales con pantalla TFT a color para análisis de señales analógicas y digitales.",
        "specifications": "Ancho de banda: 50 MHz | Canales: 2 | Muestreo: 1.0 GS/s | Pantalla: 7\" WVGA | Puerto USB frontal para captura.",
        "initial_photo_url": "/media/equipment/osciloscopio-tektronix.jpg",
    },
    {
        "career_slug": "electronica",
        "name": "Multímetro Digital de Precisión Fluke 87V",
        "category": "Instrumentación y Medición",
        "serial_number": "FLK-87V-9011",
        "location": "Laboratorio de Electrónica · Estantería C-02",
        "total_quantity": 10,
        "available_quantity": 10,
        "status": "Disponible",
        "description": "Multímetro industrial True-RMS de alta exactitud con filtro paso bajo para medición de variadores de frecuencia y circuitos de potencia.",
        "specifications": "Voltaje AC/DC: 1000V | Corriente AC/DC: 10A | Precisión DC: 0.05% | Seguridad: CAT IV 600V / CAT III 1000V.",
        "initial_photo_url": "/media/equipment/multimetro-fluke.jpg",
    },
    {
        "career_slug": "electronica",
        "name": "Fuente de Alimentación DC Regulable 0–30V / 5A",
        "category": "Potencia y Circuitos",
        "serial_number": "PSU-30V5A-104",
        "location": "Laboratorio de Electrónica · Mesa A-4",
        "total_quantity": 6,
        "available_quantity": 6,
        "status": "Disponible",
        "description": "Fuente de poder lineal programable con lectura digital independiente de voltaje y corriente y protección contra cortocircuitos.",
        "specifications": "Salida regulable: 0–30V DC | Corriente máx.: 5A | Modos: CV / CC | Ondulación: < 1 mVrms.",
        "initial_photo_url": "/media/equipment/fuente-dc.jpg",
    },
    {
        "career_slug": "electronica",
        "name": "Estación de Soldadura Digital de Precisión 70W",
        "category": "Ensamble y Prototipado",
        "serial_number": "SOLD-70W-219",
        "location": "Taller de Prototipado · Banco E-02",
        "total_quantity": 8,
        "available_quantity": 8,
        "status": "Disponible",
        "description": "Estación de cautín regulado con control de temperatura estable para montaje de componentes SMD, THT y reparación de PCBs.",
        "specifications": "Potencia: 70W | Rango térmico: 200 °C – 480 °C | Estabilidad: ±2 °C | Punta intercambiable antiestática ESD.",
        "initial_photo_url": "/media/equipment/estacion-soldadura.jpg",
    },
    {
        "career_slug": "electronica",
        "name": "Generador de Funciones DDS 25 MHz",
        "category": "Instrumentación y Medición",
        "serial_number": "GEN-DDS25-307",
        "location": "Laboratorio de Electrónica · Mesa B-2",
        "total_quantity": 5,
        "available_quantity": 5,
        "status": "Disponible",
        "description": "Generador de señales sintetizadas para pruebas de respuesta en frecuencia, filtros activos, amplificadores y circuitos lógicos.",
        "specifications": "Frecuencia: 1 µHz – 25 MHz | Formas de onda: Seno, cuadrada, triángulo, pulso | Salida: BNC 50 Ω.",
        "initial_photo_url": "/media/equipment/generador-funciones.jpg",
    },

    # --- 3. Química y Biotecnología (5) ---
    {
        "career_slug": "quimica",
        "name": "Centrífuga de Mesa Refrigerada Eppendorf 5424 R",
        "category": "Separación y Análisis",
        "serial_number": "EPP-5424R-312",
        "location": "Laboratorio de Química Limpia · L-2",
        "total_quantity": 2,
        "available_quantity": 2,
        "status": "Disponible",
        "description": "Microcentrífuga de mesa para separación de muestras biológicas y reactivos con control preciso de velocidad y rotor hermético.",
        "specifications": "Capacidad máxima: 24 x 1.5/2.0 mL | RCF Máx.: 21,130 x g | Temporizador: 30 s – 99 min | Bloqueo de tapa automático.",
        "initial_photo_url": "/media/equipment/centrifuga-eppendorf.jpg",
    },
    {
        "career_slug": "quimica",
        "name": "Balanza Analítica de Precisión (0.0001 g)",
        "category": "Pesaje y Metrología",
        "serial_number": "BAL-AN01-410",
        "location": "Cuarto de Pesaje · Mesa Q-01",
        "total_quantity": 4,
        "available_quantity": 4,
        "status": "Disponible",
        "description": "Balanza analítica electrónica con cámara corta-aires de vidrio templado para determinación gravimétrica y preparación de estándares.",
        "specifications": "Capacidad: 220 g | Legibilidad: 0.1 mg (0.0001 g) | Calibración: Interna automática | Cabina: 3 puertas deslizantes.",
        "initial_photo_url": "/media/equipment/balanza-analitica.jpg",
    },
    {
        "career_slug": "quimica",
        "name": "Espectrofotómetro UV-Vis de Mesa",
        "category": "Análisis Instrumental",
        "serial_number": "UVV-SPEC-502",
        "location": "Laboratorio Instrumental · Q-04",
        "total_quantity": 3,
        "available_quantity": 3,
        "status": "Disponible",
        "description": "Espectrofotómetro de haz único para medición de absorbancia, transmitancia y curvas de calibración en rangos ultravioleta y visible.",
        "specifications": "Rango espectral: 190 – 1100 nm | Ancho de banda: 2 nm | Lámparas: Deuterio y Tungsteno | Portaceldas: 4 posiciones.",
        "initial_photo_url": "/media/equipment/espectrofotometro-uv.jpg",
    },
    {
        "career_slug": "quimica",
        "name": "Medidor Digital de pH de Laboratorio",
        "category": "Análisis Instrumental",
        "serial_number": "PHM-LAB-609",
        "location": "Laboratorio de Química Analítica · Q-02",
        "total_quantity": 7,
        "available_quantity": 7,
        "status": "Disponible",
        "description": "Potenciómetro digital de mesa con brazo articulado y electrodo combinado de vidrio para titulaciones ácido-base y control de buffers.",
        "specifications": "Rango pH: 0.00 – 14.00 | Precisión: ±0.01 pH | Compensación térmica: Automática | Calibración: 3 puntos.",
        "initial_photo_url": "/media/equipment/medidor-ph.jpg",
    },
    {
        "career_slug": "quimica",
        "name": "Agitador Magnético con Placa Calefactora",
        "category": "Preparación de Muestras",
        "serial_number": "MAG-HT-714",
        "location": "Laboratorio de Síntesis · Campana B-3",
        "total_quantity": 9,
        "available_quantity": 9,
        "status": "Disponible",
        "description": "Placa agitadora térmica con superficie de aleación resistente a químicos para disolución homogénea y calentamiento controlado.",
        "specifications": "Velocidad: 50 – 1500 rpm | Temperatura máx.: 310 °C | Plato: 135 mm aluminio | Incluye barra magnética PTFE.",
        "initial_photo_url": "/media/equipment/agitador-magnetico.jpg",
    },

    # --- 4. Medicina y Biología (5) ---
    {
        "career_slug": "medicina",
        "name": "Microscopio Binocular Motic B1-220ASC",
        "category": "Microscopía Óptica",
        "serial_number": "MOTIC-BIO-552",
        "location": "Laboratorio de Histología · Gabinete B-04",
        "total_quantity": 6,
        "available_quantity": 6,
        "status": "Disponible",
        "description": "Microscopio óptico profesional con cabezal binocular inclinado y objetivos acromáticos de alto contraste para laminillas clínicas.",
        "specifications": "Aumento: 40x – 1000x | Iluminación: LED regulable | Platina mecánica: Doble capa | Condensador: Abbe N.A. 1.25.",
        "initial_photo_url": "/media/equipment/microscopio-motic.jpg",
    },
    {
        "career_slug": "medicina",
        "name": "Micropipeta Automática de Volumen Variable (10–100 µL)",
        "category": "Manejo de Muestras",
        "serial_number": "MPIP-100-801",
        "location": "Laboratorio Clínico · Estante M-02",
        "total_quantity": 12,
        "available_quantity": 12,
        "status": "Disponible",
        "description": "Micropipeta monocanal ergonómica autoclavable para dosificación exacta de reactivos, ensayos ELISA y preparación de PCR.",
        "specifications": "Volumen: 10 – 100 µL | Incremento: 0.1 µL | Eyector de puntas integrado | Calibración ISO 8655.",
        "initial_photo_url": "/media/equipment/micropipeta.jpg",
    },
    {
        "career_slug": "medicina",
        "name": "Estetoscopio Clínico Doble Campana Littmann",
        "category": "Diagnóstico Clínico",
        "serial_number": "EST-LIT-822",
        "location": "Clínica de Simulación · Vitrina M-05",
        "total_quantity": 10,
        "available_quantity": 10,
        "status": "Disponible",
        "description": "Estetoscopio acústico de doble campana para auscultación cardiopulmonar en prácticas de propedéutica clínica y simulación médica.",
        "specifications": "Campana: Acero inoxidable doble cara | Diafragma: Sintonizable | Tubo: Libre de látex | Olivas: Sellado suave.",
        "initial_photo_url": "/media/equipment/estetoscopio.jpg",
    },
    {
        "career_slug": "medicina",
        "name": "Baumanómetro Aneroide Clínico con Brazalete",
        "category": "Diagnóstico Clínico",
        "serial_number": "BAU-CLN-835",
        "location": "Clínica de Simulación · Vitrina M-06",
        "total_quantity": 8,
        "available_quantity": 8,
        "status": "Disponible",
        "description": "Esfigmomanómetro aneroide de lectura directa con brazalete adulto de nylon lavable y pera insufladora con válvula de precisión.",
        "specifications": "Escala: 0 – 300 mmHg | Precisión: ±3 mmHg | Brazalete: Adulto estándar (25–34 cm) | Estuche con cierre.",
        "initial_photo_url": "/media/equipment/baumanometro.jpg",
    },
    {
        "career_slug": "medicina",
        "name": "Modelo Anatómico Didáctico de Cráneo Humano",
        "category": "Anatomía y Simulación",
        "serial_number": "ANA-CRN-849",
        "location": "Anfiteatro de Anatomía · Estante A-01",
        "total_quantity": 5,
        "available_quantity": 5,
        "status": "Disponible",
        "description": "Réplica anatómica a escala 1:1 desmontable en 3 partes (bóveda craneal, base y mandíbula articulada) para estudio osteológico.",
        "specifications": "Escala: 1:1 tamaño real | Partes: 3 piezas desmontables | Material: PVC médico lavable | Suturas y forámenes visibles.",
        "initial_photo_url": "/media/equipment/modelo-anatomico.jpg",
    },

    # --- 5. Producción Audiovisual y Diseño (4) ---
    {
        "career_slug": "audiovisual",
        "name": "Cámara DSLR Canon EOS 650D (Lente 18–55 mm)",
        "category": "Fotografía y Video",
        "serial_number": "CAM-DSLR-901",
        "location": "Estudio Audiovisual · Bóveda P-01",
        "total_quantity": 4,
        "available_quantity": 4,
        "status": "Disponible",
        "description": "Cámara réflex digital APS-C con lente estándar estabilizado para cobertura fotográfica, cortometrajes y documentación de eventos.",
        "specifications": "Sensor: CMOS APS-C 18 MP | Video: Full HD 1080p | Pantalla: Táctil abatible 3\" | Incluye: Lente 18–55 mm, batería y cargador.",
        "initial_photo_url": "/media/equipment/camara-dslr.jpg",
    },
    {
        "career_slug": "audiovisual",
        "name": "Trípode Profesional de Aluminio con Cabezal Fluido",
        "category": "Estabilización y Soporte",
        "serial_number": "TRI-PRO-914",
        "location": "Estudio Audiovisual · Rack P-03",
        "total_quantity": 6,
        "available_quantity": 6,
        "status": "Disponible",
        "description": "Trípode telescópico de aluminio de 3 secciones con cabezal panorámico de liberación rápida para tomas fijas y paneos suaves.",
        "specifications": "Altura máxima: 168 cm | Carga soportada: 6 kg | Cabezal: Fluido 2 ejes con zapata rápida | Nivel de burbuja integrado.",
        "initial_photo_url": "/media/equipment/tripode-profesional.jpg",
    },
    {
        "career_slug": "audiovisual",
        "name": "Micrófono de Condensador Cardioide de Estudio",
        "category": "Audio y Grabación",
        "serial_number": "MIC-STD-928",
        "location": "Cabina de Audio · Gabinete P-04",
        "total_quantity": 5,
        "available_quantity": 5,
        "status": "Disponible",
        "description": "Micrófono de diafragma grande con filtro antipop y suspensión elástica para locución, doblaje, podcasting y captura vocal.",
        "specifications": "Patrón polar: Cardioide | Respuesta: 20 Hz – 20 kHz | Conexión: XLR (Phantom +48V) | Incluye: Filtro antipop y shockmount.",
        "initial_photo_url": "/media/equipment/microfono-condensador.jpg",
    },
    {
        "career_slug": "audiovisual",
        "name": "Tableta Gráfica Wacom Intuos Pro",
        "category": "Diseño e Ilustración",
        "serial_number": "TAB-GFX-942",
        "location": "Taller de Diseño Digital · Estante D-02",
        "total_quantity": 7,
        "available_quantity": 7,
        "status": "Disponible",
        "description": "Tableta digitalizadora profesional con lápiz inalámbrico sensible a la presión e inclinación para ilustración, retoque y modelado 3D.",
        "specifications": "Niveles de presión: 2048+ | Botones: ExpressKeys programables + Touch Ring | Conexión: USB | Incluye: Lápiz y portalápiz.",
        "initial_photo_url": "/media/equipment/tableta-grafica.jpg",
    },
]


def seed_database():
    models.Base.metadata.create_all(bind=database.engine)
    db = database.SessionLocal()

    try:
        demo_mode = os.environ.get("DEMO_MODE", "false").strip().lower() == "true"
        admin_password = os.environ.get("INITIAL_ADMIN_PASSWORD", "").strip()
        student_password = os.environ.get("INITIAL_STUDENT_PASSWORD", "").strip()

        if not admin_password and demo_mode:
            admin_password = "admin123"
        if not student_password and demo_mode:
            student_password = "estudiante123"

        # 1. Upsert all 5 university careers
        careers_by_slug = {}
        for c_data in CAREERS_DATA:
            career = db.query(models.Career).filter(models.Career.slug == c_data["slug"]).first()
            if not career:
                career = models.Career(**c_data)
                db.add(career)
                db.flush()
                print(f"Carrera creada: {career.name}")
            else:
                career.name = c_data["name"]
                career.short_name = c_data["short_name"]
                career.code = c_data["code"]
                career.description = c_data["description"]
            careers_by_slug[career.slug] = career

        db.commit()
        default_career = careers_by_slug["software"]

        # 2. Seed per-career demo users & assign legacy users missing career_id
        for u_data in DEMO_USERS_DATA:
            career = careers_by_slug[u_data["career_slug"]]
            existing = db.query(models.User).filter(models.User.email == u_data["email"]).first()
            if not existing:
                raw_pwd = admin_password if u_data["role"] == models.UserRole.ADMIN.value else student_password
                if not raw_pwd:
                    if u_data["email"] == "admin@lab.edu":
                        raise RuntimeError(
                            "Define INITIAL_ADMIN_PASSWORD en el entorno o activa DEMO_MODE=true para sembrar el administrador inicial."
                        )
                    continue
                new_user = models.User(
                    full_name=u_data["full_name"],
                    email=u_data["email"],
                    hashed_password=auth.get_password_hash(raw_pwd),
                    role=u_data["role"],
                    status=models.UserStatus.ACTIVE.value,
                    student_id_number=u_data["student_id_number"],
                    phone=u_data["phone"],
                    career_id=career.id,
                )
                db.add(new_user)
                print(f"Usuario demo creado: {u_data['email']} -> {career.short_name}")
            else:
                if existing.career_id is None:
                    existing.career_id = career.id
                # Ensure legacy admin@lab.edu aligns with Software if upgrading from single-career seed
                if u_data["email"] == "admin@lab.edu":
                    if existing.career_id != career.id:
                        existing.career_id = career.id
                    if existing.full_name == "Dra. Elena Rostova (Administradora)":
                        existing.full_name = u_data["full_name"]

        # Any other registered users without career_id fall back to default Software career
        db.flush()
        orphan_users = db.query(models.User).filter(models.User.career_id.is_(None)).all()
        for ou in orphan_users:
            ou.career_id = default_career.id

        db.commit()

        # 3. Seed/upgrade all 25 equipment items across 5 careers
        for eq_data in SAMPLE_EQUIPMENTS:
            career = careers_by_slug[eq_data["career_slug"]]
            payload = {k: v for k, v in eq_data.items() if k != "career_slug"}
            payload["career_id"] = career.id

            existing = (
                db.query(models.Equipment)
                .filter(
                    (models.Equipment.name == payload["name"])
                    | (models.Equipment.serial_number == payload["serial_number"])
                )
                .first()
            )
            if not existing:
                db.add(models.Equipment(**payload))
                print(f"Equipo agregado ({career.short_name}): {payload['name']}")
            else:
                if existing.career_id is None or existing.career_id != career.id:
                    existing.career_id = career.id
                    existing.category = payload["category"]
                    existing.location = payload["location"]
                if (
                    not existing.initial_photo_url
                    or existing.initial_photo_url.startswith("https://images.unsplash.com/")
                ):
                    existing.initial_photo_url = payload["initial_photo_url"]

        # Flush updates before scanning for truly orphaned custom equipment
        db.flush()
        orphan_eqs = db.query(models.Equipment).filter(models.Equipment.career_id.is_(None)).all()
        for oeq in orphan_eqs:
            oeq.career_id = default_career.id

        db.commit()

        # 4. Backfill activity_logs.career_id where NULL
        orphan_logs = db.query(models.ActivityLog).filter(models.ActivityLog.career_id.is_(None)).all()
        if orphan_logs:
            for al in orphan_logs:
                inferred_career_id = None
                if al.equipment_id:
                    eq_ref = db.query(models.Equipment).filter(models.Equipment.id == al.equipment_id).first()
                    if eq_ref:
                        inferred_career_id = eq_ref.career_id
                if inferred_career_id is None and al.target_user_id:
                    u_ref = db.query(models.User).filter(models.User.id == al.target_user_id).first()
                    if u_ref:
                        inferred_career_id = u_ref.career_id
                al.career_id = inferred_career_id or default_career.id
            db.commit()

        print("Base de datos multicarrera inicializada y actualizada exitosamente.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
