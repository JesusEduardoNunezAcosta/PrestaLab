# PrestaLab — Guía rápida de marca

## 1. El logotipo
- **Idea:** Una **P** geométrica sólida cuyo contrapunzón dibuja la silueta de un matraz de laboratorio en espacio negativo, uniendo la inicial de la marca con su entorno científico en un solo gesto.
- **Versiones maestras** (en `brand/masters/`, 100 % trazados vectoriales sin texto vivo):
  - **Horizontal (principal):** `prestalab-horizontal-color.svg` — para barra de navegación, documentos y encabezados.
  - **Apilado:** `prestalab-stacked-color.svg` — para pantallas de inicio, portadas y credenciales.
  - **Solo símbolo:** `prestalab-symbol-color.svg` — para avatares, ícono de app y sellos.
  - **Solo logotipo:** `prestalab-wordmark-color.svg` — cuando el espacio vertical es muy reducido.
  - **Símbolo pequeño (16–24 px):** `prestalab-symbol-small.svg` — corte óptico con hueco más amplio para favicons.
- **Archivos exportados:** En `brand/exports/` encontrarás variantes en negro, blanco (negativo), monocromo azul, PNGs de alta resolución y el set completo de íconos web (`favicon.ico`, PNGs, `site.webmanifest`).

## 2. Área de respeto (Clear space)
Mantén un margen libre alrededor del logotipo equivalente a **1 × el ancho del tallo de la P** (la barra vertical izquierda del símbolo) en los cuatro lados. Esta zona escala proporcionalmente con el tamaño del logo.

## 3. Tamaño mínimo
| Versión | Pantalla | Impresión |
|---|---|---|
| Lockup horizontal | 110 px de ancho | 28 mm de ancho |
| Símbolo solo | 16 px (usar `prestalab-symbol-small.svg` o `favicon.ico`) | 6 mm |

## 4. Paleta de color
| Nombre | HEX | RGB | CMYK (aprox.) | Pantone (aprox.) | Uso |
|---|---|---|---|---|---|
| **Azul Laboratorio** | `#0066CC` | `0, 102, 204` | `100, 50, 0, 20` | `285 C` | Símbolo, palabra «Lab», acentos |
| **Grafito Neutro** | `#111827` | `17, 24, 39` | `56, 38, 0, 85` | `Black 6 C` | Palabra «Presta», fondos oscuros |
| **Superficie Clara** | `#F5F5F7` | `245, 245, 247` | `1, 1, 0, 3` | — | Fondos neutros de interfaz |
| **Blanco** | `#FFFFFF` | `255, 255, 255` | `0, 0, 0, 0` | — | Fondos principales y versión en negativo |

**Combinaciones aprobadas:**
- Versión a color sobre **blanco (`#FFFFFF`)** o **superficie clara (`#F5F5F7`)**.
- Versión **blanca (negativo)** sobre **Azul Laboratorio (`#0066CC`)** o **Grafito (`#111827`)**.
- Versión **negra** sobre blanco para impresión monocromática o documentos en escala de grises.

## 5. Tipografía del sistema
- **Logotipo:** Trazados geométricos personalizados (no requiere fuente instalada).
- **Interfaz y documentos:** `Inter` / `Segoe UI` / pila sans-serif del sistema (`-apple-system, BlinkMacSystemFont, sans-serif`).

## 6. Usos incorrectos (Qué evitar)
- No deformar, estirar ni inclinar el logotipo.
- No cambiar los colores fuera de la paleta aprobada ni aplicar degradados o sombras.
- No reordenar ni cambiar la proporción entre el símbolo y la palabra «PrestaLab».
- No recrear el nombre «PrestaLab» escribiéndolo con otra tipografía junto al símbolo.
- No colocar la versión a color sobre fondos oscuros o fotografías con mucho ruido sin un contenedor sólido.

## 7. Notas de entrega
- **Favicon web actualizado:** `frontend/public/favicon.svg` ya utiliza el corte óptico `prestalab-symbol-small.svg`.
- **Tablero de presentación:** `brand/presentation/board.html` (y diapositivas PNG en `brand/presentation/slides/`).
- **Nota legal:** Esta entrega no incluye búsqueda de registro marcario; se recomienda verificar disponibilidad en bases de datos de marcas antes de un registro comercial.
