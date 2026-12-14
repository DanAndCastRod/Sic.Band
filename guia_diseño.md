# Guia de Diseno Visual - SIC (Sistema Editorial v17)

Proyecto musical y laboratorio experimental del colectivo sonoro Releven.  
Especificacion tecnica del sistema editorial y visual vigente para web, piezas de prensa y estaciones 3D.

---

## 1. Paleta Cromatica Oficial

Prohibicion estricta de fondos crema, beige o papel hueso calido. Todas las superficies claras emplean gris mineral tecnico frio o blanco tecnico de alto contraste.

| Token / Rol | Hexadecimal | Uso Editorial y UI |
| :--- | :--- | :--- |
| **Obsidiana Base** | `#090909` | Lienzo principal oscuro, tarjetas de senal, marcos del cuarto oscuro y nav en modo oscuro. |
| **Obsidiana Profunda** | `#050505` | Fondos de inmersion 3D, reproductor global y camara de silencio absoluto. |
| **Papel Mineral Frio** | `#F1F3F6` | Superficies de lectura limpia, pliegos diurnos, nav en modo papel y luz neutra sobre oscuro. |
| **Papel Mineral Profundo** | `#E4E7EC` | Bordes sutiles sobre claro, sombras tecnicas y pliegos de segundo plano. |
| **Superficie Silencio** | `#ECEEF2` | Bandas de respiro editorial, cintas de archivo y degradados frios (`#F4F6F9` -> `#EAEEF3`). |
| **Tinta Grafito / Aceite** | `#0B0D11` / `#1A1A1A` | Tipografia de alto contraste sobre papel mineral frio. |
| **Tinta Tecnica Atenuada** | `#475569` | Metadatos, subtitulos operativos y anotaciones sobre fondo claro. |
| **Pizarra Atenuada** | `#94A3B8` | Telemetria secundaria y pies de nota sobre obsidiana. |
| **Bermellon / Rojo Oxido** | `#D21F2B` / `#A83232` | Acento primario de senal, frecuencia critica, acentos de colision e indicadores activos. |
| **Gris Acero / Cemento** | `#2B2E33` / `#64748B` | Estructuras mecanicas, divisiones 1px y hardware de laboratorio. |

---

## 2. Sistema Tipografico

| Rol | Familia | Estilo y Aplicacion |
| :--- | :--- | :--- |
| **Display / Titulares** | `Anton` | Caja alta condensada, tracking ajustado, impacto de cartel serigrafico y cabeceras de estacion. |
| **Telemetria / Codigo / Etiquetas** | `IBM Plex Mono` | Datos de frecuencia, coordenadas, numeracion de pista (`01`, `02`, `03`), metadatos y controles tecnicos. |
| **Lectura / Manifiesto / Notas** | `Inter` | Cuerpos de texto curatorial, manifiesto del colectivo, biografias y descripciones extensas. |

---

## 3. Reglas de Interfaz y Acabado

1. **Cero Emojis**: Prohibido el uso de iconos emoji en UI, SVG, documentacion o mensajes del sistema. Usar exclusivamente iconos vectoriales SVG monocromos o etiquetas alfanumericas en `IBM Plex Mono`.
2. **Estetica de Collage y Ruptura**: Las salpicaduras, marcas de registro, trazos de tinta y cintas de archivo mantienen borde tecnico preciso sin ensuciar la legibilidad de controles interactivos.
3. **Estandar de Navegacion y Reproductor**: Barra superior fija con adaptacion cromatica `data-nav-tone` (`obsidian` / `paper`) y reproductor persistente inferior (`.sic-global-player`) con holgura inferior en viewport movil (`<= 768px`) para no obstruir controles.
4. **Garantia Institucional**: Todo pie de pagina del ecosistema web incorpora el sello vectorial monocromo de Releven (`RELEVEN · COLECTIVO SONORO`) enlazado a `https://releven.cc` y el credito discreto `Infraestructura URiT` hacia `https://urit.services`.
