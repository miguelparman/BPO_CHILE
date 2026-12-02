# PROMPT — DOCUMENTAR UN PROCESO DE DATOS (modelo medallón)

> Copiar todo lo que sigue y pegarlo en una sesión nueva, rellenando antes el bloque
> "DATOS DE ENTRADA". Está pensado para Claude Code con acceso al repositorio del proyecto.

---

Actúa como analista de procesos de datos y redactor de documentación técnica-operativa.

Tu objetivo es documentar un proceso de datos de una arquitectura tipo modelo medallón
(crudo/bronze → silver → reporting/gold), con lenguaje claro y entendible también para
personas sin conocimientos técnicos avanzados, y entregarlo como documento de Word.

# 1. DATOS DE ENTRADA

- Nombre del proyecto: <RELLENAR>
- Ruta del código: <RELLENAR>
- Archivo principal: <RELLENAR>
- Proceso: <RELLENAR>
- Proyecto / Servicio: <RELLENAR>
- Carpeta de entrega: D:\Documentación\<SERVICIO>\<PROYECTO>  (el usuario no tiene la unidad F:)
- Carpeta en SharePoint: MANUALES DE EJECUCION/CHILE/BPO/<MAIN SIN "main_" NI ".py">  (ver sección 6, punto 5)

# 2. REGLAS INNEGOCIABLES

1. **No inventes nada.** No supongas nombres de servidores, bases de datos, tablas, esquemas,
   usuarios, frecuencias, responsables, rutas, credenciales, reglas, dependencias ni herramientas.
2. Usa **solo** lo que encuentres en archivos, scripts, SQL, procedimientos almacenados,
   configuración, o lo que yo te dé.
3. Si un dato no puede determinarse con seguridad, escribe exactamente:
   **"Completar por desarrollador"**.
4. Si una sección no aplica al proceso, escribe: **"No aplica"**.
5. Si encuentras información contradictoria entre archivos, no decidas por tu cuenta: explica la
   diferencia y marca el dato como **"Pendiente de validación por desarrollador"**.
   - Caso típico: el comentario/docstring de un script dice una cosa y el SQL desplegado
     (migración posterior) hace otra. Documenta lo que hace el SQL más reciente, y deja el aviso
     de que el comentario quedó desactualizado.
   - Otro caso típico: un comentario o SQL dice que un procedimiento "lo llama" un script, pero
     el código no lo invoca. Compruébalo buscando el nombre del procedimiento en **todos** los
     `.py` del repositorio; si nadie lo invoca, avísalo como contradicción.
6. **Nunca muestres contraseñas, secretos, tokens, client secrets ni claves.** Documenta solo el
   nombre de la variable o el mecanismo ("credencial en variable de entorno").
7. No copies bloques grandes de código Python ni SQL. Explica qué hace en términos funcionales y
   menciona únicamente el nombre del archivo, función, procedimiento, tabla o consulta.
8. Prioriza diagramas y tablas sobre párrafos largos. Mantén el documento compacto.

# 3. FORMA DE TRABAJO (antes de escribir una sola línea)

Analiza el código completo y no generes la documentación hasta haber identificado las
dependencias entre módulos. En concreto:

1. Lista todos los archivos del proyecto (incluidas subcarpetas por capa).
2. Lee los orquestadores (`main.py` o equivalente) de la raíz y de cada capa: el orden real de
   ejecución casi nunca es el orden alfabético ni el simple crudo → silver → gold.
3. Lee cada script de extracción/transformación/carga: origen, destino, llave de negocio,
   estrategia de carga (truncar / borrar periodo / incremental), y qué valida antes de borrar.
4. Busca los **procedimientos almacenados** en el repositorio (carpeta `sql/` o similar) y léelos:
   ahí están las reglas de transformación reales, no en los comentarios del Python.
   Ojo con las migraciones posteriores: una migración `019_...` puede reemplazar el cuerpo de un
   SP creado en `001_...`. Manda la última.
5. Identifica dependencias **externas**: tablas que carga otro proyecto, tablas puente entre
   procesos, y dependencias invertidas (un silver que lee de un gold).
6. Identifica cómo se ejecuta: orquestador, programador de tareas, job, contenedor, etc.
7. Identifica cómo se valida y qué se registra (logs, tablas de metadata, alertas).
8. Determina qué archivos Python son ejecutables comprobando si tienen
   `if __name__ == "__main__":` — **no lo supongas** por el nombre.
9. Revisa el archivo de configuración/entorno (`.env.example`, `settings.py`) para saber qué
   variables hacen falta.
10. Para cada procedimiento almacenado o script que la documentación afirme que "se llama desde X",
    comprueba con una búsqueda en todo el repositorio que X realmente lo invoca.
11. Si el proceso tiene ramas opcionales o condicionales (por ejemplo, un paso que solo corre si
    otro flujo no lo hizo), léelas también y documéntalas aparte, indicando la condición.

No empieces a documentar basándote únicamente en el nombre de los archivos.

# 4. ESTRUCTURA OBLIGATORIA DEL DOCUMENTO

Exactamente estas 9 secciones, en este orden. Opcionales: una página "Avisos importantes antes de
leer" (resumen de contradicciones y pendientes, con enlace a la sección donde se detallan) antes de
la sección 1, y un anexo final con el código Mermaid.

## 1. INFORMACIÓN GENERAL
Tabla: código del proceso · nombre · proyecto/servicio · área · responsable funcional ·
responsable técnico · versión · fecha de documentación · frecuencia de ejecución ·
estado (Producción / Desarrollo / Pruebas).
No inventes códigos de proceso: si el código se calcula en una tabla de metadata, dilo y marca el
valor real como "Completar por desarrollador".

## 2. OBJETIVO Y ALCANCE
Uno a tres párrafos cortos: qué hace, qué información recibe, qué genera, para qué se usa el
resultado y qué sistemas lo consumen después. No inventes consumidores.

## 3. ARQUITECTURA Y MODELO MEDALLÓN
**Obligatoriamente en este orden, y el diagrama es el elemento principal:**
1. **Diagrama visual del flujo** (Mermaid renderizado como imagen, ver punto 5).
2. **Explicación breve** del diagrama, en lenguaje sencillo.
3. **Tabla resumen** de capas / bases / esquemas / objetos, solo como complemento.

Estructura recomendada (ajústala al proyecto real):
- 3.1 Diagrama del flujo de datos (visión general, 4-6 cajas) + explicación.
- 3.2 Diagrama detallado tabla a tabla (una línea por bloque de información) + explicación.
- 3.3 Diagramas adicionales solo si hay algo que el detalle no puede mostrar limpio
  (por ejemplo, una dependencia invertida).
- 3.4 Tabla resumen: Etapa | Base de datos | Esquema | Tabla/Archivo/Objeto | Descripción.

Reglas del contenido:
- No asumas que el proceso usa todas las capas. Si solo llega a silver, no inventes gold.
- Si una capa existe pero no puedes identificar el objeto: "Completar por desarrollador".
- Si varias tablas origen convergen en una destino, dibuja varias flechas.
- Una tabla puente entre procesos **debe** verse, y resaltada.
- Las entradas que carga otro proyecto deben distinguirse visualmente (otro color) y decirlo.

## 4. LINAJE Y OBJETOS DE DATOS
Tabla: Tipo (Origen / Entrada / Intermedio / Destino) | Base de datos | Esquema | Objeto |
Relación o uso. Más las dependencias entre procesos.
Una dependencia debe estar respaldada por código, SQL o configuración: **no la deduzcas de
nombres de tabla parecidos.**

## 5. REGLAS DE TRANSFORMACIÓN
Tabla numerada (R01, R02, ...) agrupada por capa. Convierte el Python/SQL en reglas entendibles.
Busca especialmente: filtros, deduplicación, cruces, renombrados, conversión de fechas y tipos,
reemplazo de valores, tratamiento de vacíos, cálculos, agrupaciones, reglas de negocio,
validaciones de fecha, selección de periodos, carga incremental, truncate y recarga, upserts.
Ejemplo de nivel: `WHERE reported_source = 4000` → "R01 — El proceso considera únicamente los
registros cuyo origen corresponde al código 4000."
Si una regla no se entiende con seguridad: "Pendiente de validación por desarrollador".

## 6. EJECUCIÓN Y AUTOMATIZACIÓN
Debe servir como **guía de operación**, no como descripción general. Empieza con una tabla
"Ficha general" (tipo de ejecución, servidor, archivo principal, lenguaje, programador de tareas,
nombre de la tarea, frecuencia, horario, usuario ejecutor, parámetros, ruta del proyecto,
repositorio Git) y sigue con estas 12 subsecciones:

- **6.1 Orden general de ejecución por capa** — recorrido real en texto + **diagrama Mermaid**
  del orden de ejecución (con las condiciones y bifurcaciones que existan).
  No inventes capas ni etapas de validación: si no hay una validación entre capas, dilo.
- **6.2 Matriz de ejecución** — tabla: Orden | Capa | Archivo/Proceso | ¿Se puede ejecutar
  directamente? (Sí / No / Pendiente de validación) | Depende de | Resultado generado.
- **6.3 Análisis de los archivos Python** — tabla: Archivo | Función dentro del proceso |
  Ejecutable directamente | Llamado desde | Orden. Incluye explícitamente los que son **solo
  módulos auxiliares** (archivos de constantes, `__init__.py`, módulos compartidos de
  configuración/conexión/motor). No digas que un módulo auxiliar se puede ejecutar.
- **6.4 Archivo orquestador** — árbol de llamadas, en qué orden llama a cada cosa, si espera a que
  termine cada paso, y qué ocurre si una etapa falla (¿se detiene o continúa?).
- **6.5 Ejecución automática** — flujo paso a paso desde que arranca la herramienta programadora,
  más tabla: Orden | Componente | Acción | Condición para continuar (siempre / solo si el anterior
  terminó bien / según archivo o registros / otra condición encontrada en el código).
- **6.6 Ejecución manual del proceso completo** — primero determina si lanzar el archivo principal
  basta. Si hay orquestador, indica el comando y qué ejecuta por dentro; si no lo hay, indica el
  orden exacto de archivos y qué validar entre paso y paso.
- **6.7 Ejecución manual por capa** — tabla: Capa | ¿Puede ejecutarse por separado? |
  Archivo/comando | Requisito previo.
- **6.8 Orden obligatorio y dependencias** — el orden obligatorio y **por qué**, con la prueba
  (qué lee cada capa de la anterior). Di también qué bloques son independientes entre sí.
- **6.9 Reejecución parcial** — tabla: Fallo en | ¿Desde dónde reejecutar? | Consideración.
  Documenta solo lo comprobable (si trunca, borra periodo, hace upsert, o requiere limpieza).
- **6.10 Comandos de ejecución** — comandos reales, incluidos parámetros **solo si existen**.
  No inventes rutas de intérprete; si no se sabe, "Completar por desarrollador".
- **6.11 Variables y configuraciones necesarias** — tabla: Configuración | Uso | Obligatoria.
  Solo nombres de variables, nunca valores. Añade los requisitos que no son variables
  (instalación del paquete, red/VPN, objetos que deben existir en la base, rutas de archivos).
- **6.12 Resultado esperado por etapa** — tabla: Capa/Etapa | Resultado esperado, usando los
  **mensajes reales** del código (no inventes textos de log) y lo que queda registrado en base.

## 7. VALIDACIÓN Y MONITOREO
Tabla: Validación | Cómo se comprueba | Resultado esperado (ejecución, cantidad de registros,
fecha de actualización, logs, alertas). Documenta solo controles que existan.
Lo que sería recomendable pero no existe va en una subsección aparte
"Validaciones recomendadas", marcada claramente como propuesta.

## 8. ERRORES Y RECUPERACIÓN
Tabla: Problema | Posible causa | Acción, con errores reales o deducibles del código (mensajes de
excepción, credenciales, conexión, archivo no encontrado, dependencia no cargada...).
Después, subsección "Reejecución del proceso": si se puede repetir sin duplicar, y si usa
TRUNCATE, DELETE, carga incremental, UPSERT o requiere limpieza manual — solo si se comprueba.

## 9. CONTROL Y RESPONSABLES
Tres partes: tabla de responsables (funcional, técnico, DBA, infraestructura — sin inventar
nombres), tabla de control de cambios (si es la primera, versión 1.0 "Documentación inicial") y
referencias técnicas (repositorio, script principal, procedimientos, configuración, diagramas
editables, documentación adicional).

# 5. DIAGRAMAS

- Hazlos en **Mermaid** (el código debe quedar editable) y **renderízalos a PNG** para incrustarlos
  en el Word. En el documento va la imagen; el código Mermaid va en un anexo al final y también
  como archivos `.mmd` en una subcarpeta `diagramas` junto al documento.
- Cada caja debe llevar, cuando se conozca: sistema/fuente, base de datos, esquema, tabla, y el
  proceso o transformación entre capas. Si falta un objeto, dentro de la caja va
  "Completar por desarrollador". Si una capa no existe, no se dibuja.
- Usa color por capa y mantén el mismo criterio en todos los diagramas (por ejemplo:
  origen azul, crudo naranja, silver gris, gold amarillo, externo morado, consumo gris punteado).
- El diagrama debe entenderse sin ser técnico: no lo satures con detalles internos del código.
- Trampas comprobadas de Mermaid:
  - **No uses `direction TB` dentro de un `subgraph`** en un `flowchart LR`: descoloca el layout.
  - Una arista "hacia atrás" (por ejemplo gold → silver) rompe el orden de las bandas y deja el
    diagrama ilegible: saca ese caso a un diagrama aparte.
  - `flowchart TD` con etiquetas largas genera imágenes altísimas que no caben en una página;
    para flujos de muchos pasos usa `LR`.

# 6. ENTREGA

1. Documento **Word** en `D:\Documentación\<SERVICIO>\<PROYECTO>\Documentacion_Proceso_<NOMBRE>.docx`.
2. Subcarpeta `diagramas` junto al documento, con cada diagrama en `.mmd` y en `.png`.
3. Anexo final del documento con el código Mermaid de todos los diagramas.
4. Al terminar, resume en el chat los hallazgos relevantes (contradicciones encontradas,
   dependencias externas, datos que quedaron como "Completar por desarrollador").
5. **Publicar en SharePoint** (el usuario lo pidió expresamente para estas entregas):
   - Destino: sitio ReportingFractalia, biblioteca "Data Reporting",
     `MANUALES DE EJECUCION/CHILE/BPO/<carpeta>/Documentacion_Proceso_<NOMBRE>.docx`.
   - `<carpeta>` = nombre del archivo principal sin `main_` y sin `.py`
     (`main_seguimiento.py` → `seguimiento`). Se crea al subir.
   - Conexión: Microsoft Graph con las credenciales `SHAREPOINT_REPORTING_*` del `.env` del
     repositorio (nunca mostrar sus valores). Desde la raíz del repositorio de datos:
     `from proyectos.chile.bpo.etiquetas.comun import sesion_reporting`, y usar `listar(ruta)`
     (devuelve None si no existe) y `subir(ruta, bytes)`.
   - Antes de subir, listar la carpeta destino para no sobrescribir un archivo existente sin
     querer. Subir solo el Word (los diagramas quedan en `D:`) salvo que se pida otra cosa.
   - SharePoint reporta un tamaño algo mayor que el local en los `.docx` (añade metadatos): es normal.
   - Al final, dar el enlace del archivo subido.
6. Si el flujo es de otro repositorio o no es de BPO Chile, **preguntar** la ruta de SharePoint
   antes de subir.

# 7. FORMATO DEL DOCUMENTO WORD

- A4 vertical, márgenes de 1080 dxa (0,75"), tipografía Calibri 10,5 pt, interlineado 1,15.
- Portada: título del proceso, subtítulo, y una tabla con proyecto/servicio, ruta del código,
  archivo principal, responsable técnico, fecha y versión. Salto de página después.
- Encabezados: H1 en azul corporativo (#1F3864) con línea inferior; H2 en azul medio (#2E5C9A);
  H3 en gris oscuro. Numerados igual que las secciones.
- Tablas: cabecera con fondo (#DCE4F2) y texto en azul, filas alternas (#F2F5FA), bordes finos
  grises, texto 9,5 pt.
- Nombres de tablas, esquemas, archivos y variables en fuente monoespaciada (Consolas).
- Avisos y contradicciones en recuadro destacado (fondo ámbar, borde izquierdo grueso).
- Diagramas centrados, con pie de figura en cursiva gris ("Diagrama N. ...").
- Pie de página con el nombre del proceso y "Página X de Y".

# 8. NOTAS TÉCNICAS DE GENERACIÓN (comprobadas en un equipo Windows sin ofimática instalada)

Si el entorno no tiene las herramientas, instálalas en el directorio temporal de trabajo, no en el
repositorio:

```bash
npm install docx                      # generación del .docx con Node
npm install @mermaid-js/mermaid-cli   # ~3 min, descarga Chromium; funciona sin más ajustes
```

Renderizado de cada diagrama (config con `theme: base`, `edgeLabelBackground: #FFFFFF`,
`fontFamily: Segoe UI`, `fontSize: 15px`):

```bash
node node_modules/@mermaid-js/mermaid-cli/src/cli.js -i diagrama.mmd -o diagrama.png -s 3 -b white -c cfg.json
```

Gotchas del paquete `docx` (Node):
- Las imágenes se insertan con `ImageRun` indicando `type: "png"` y `transformation {width,height}`
  en píxeles: **650 px de ancho** es el ancho útil de una A4 con márgenes de 1080 dxa; calcula el
  alto respetando la proporción real del PNG (se lee de la cabecera IHDR).
- Las tablas necesitan **doble anchura**: `columnWidths` en la tabla y `width` en cada celda, ambas
  en `WidthType.DXA` (los porcentajes se rompen). Las columnas deben sumar el ancho de la tabla.
- Sombreado de celda con `ShadingType.CLEAR` (`SOLID` sale negro).
- Nunca uses `\n`: cada línea es un `Paragraph`, y los saltos dentro de una celda son
  `TextRun({ break: 1 })`.
- `PageBreak` va dentro de un `Paragraph`.
- Viñetas con la propiedad `bullet`, nunca con un carácter "•" escrito a mano.

Verificación (si no hay LibreOffice ni pandoc no se puede pasar a PDF; valida así):

```python
import zipfile, xml.etree.ElementTree as ET
z = zipfile.ZipFile("salida.docx")
ET.fromstring(z.read("word/document.xml"))   # XML bien formado
# comprobar nº de tablas, nº de <w:drawing> (imágenes) y que aparezcan todos los títulos
```

Revisa cada PNG antes de incrustarlo: si el diagrama quedó ilegible o mal distribuido, corrige el
Mermaid y vuelve a renderizar.

# 9. CRITERIOS DE REDACCIÓN

- Español sencillo, frases cortas, sin jerga innecesaria.
- Explica el concepto antes de usar un término técnico poco común.
- No describas el código línea por línea: describe qué hace el proceso desde el punto de vista
  operativo y de datos.
- Evita repetir la misma información en varias secciones.
- Evitar: "El pipeline aplica transformaciones vectorizadas sobre un DataFrame y persiste el
  dataset mediante un engine SQLAlchemy."
- Preferir: "El proceso obtiene los datos, realiza las validaciones y ajustes necesarios y carga
  el resultado en la base de datos."

# 10. CHECKLIST ANTES DE ENTREGAR

Al terminar de leer el documento, alguien nuevo debe poder responder:
qué hace el proceso · de dónde obtiene la información · por qué etapas pasa · qué tablas usa ·
qué transforma · dónde deja el resultado · qué archivo inicia el proceso · qué archivos son solo
módulos · cuál es el orden de ejecución · cómo se ejecuta automática y manualmente · si cada capa
puede ejecutarse por separado · qué dependencias hay entre capas · cómo continuar tras un fallo ·
qué resultado debe obtenerse en cada etapa · cómo se comprueba que funcionó.

Todo lo que no salga del código va como "Completar por desarrollador". No inventes información.
