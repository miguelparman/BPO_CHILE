const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, Footer,
  PageNumber, AlignmentType, WidthType, ShadingType, BorderStyle, LevelFormat, PageBreak,
} = require("docx");

const OUT_DIR = process.argv[2];
const DIAG_DIR = path.join(__dirname, "diagramas");
const OUT_DOC = path.join(OUT_DIR, "Documentacion_Proceso_Trafico_BPO_Chile.docx");
const TITULO = "Flujo de Tráfico BPO Chile";
const W = 9746; // ancho útil en dxa (A4, márgenes 1080)
const AZUL = "1F3864", AZUL2 = "2E5C9A", GRIS = "404040";
const CFD = "Completar por desarrollador";
const PVD = "Pendiente de validación por desarrollador";

// ---------- helpers ----------
function runs(text, o = {}) {
  const base = { font: o.font || "Calibri", size: o.size || 21, color: o.color, bold: o.bold, italics: o.italics };
  const out = [];
  const lines = String(text).split("\n");
  lines.forEach((line, li) => {
    const parts = line.split("`");
    parts.forEach((seg, i) => {
      if (seg === "" && parts.length > 1) return;
      const mono = i % 2 === 1;
      // **negrita**
      const b = seg.split("**");
      b.forEach((s, j) => {
        if (s === "") return;
        const r = { ...base, text: s, bold: base.bold || j % 2 === 1 };
        if (mono) { r.font = "Consolas"; r.size = Math.max((o.size || 21) - 1, 16); }
        if (li > 0 && out.length && i === 0 && j === 0 && !out._brk) { r.break = 1; out._brk = true; }
        out.push(new TextRun(r));
      });
    });
    if (li < lines.length - 1) out._brk = false;
  });
  // marcar saltos: se reconstruye de forma simple
  return rebuild(text, o);
}
function rebuild(text, o) {
  const base = { font: o.font || "Calibri", size: o.size || 21, color: o.color, bold: o.bold, italics: o.italics };
  const res = [];
  String(text).split("\n").forEach((line, li) => {
    let first = true;
    line.split("`").forEach((seg, i) => {
      seg.split("**").forEach((s, j) => {
        if (s === "") return;
        const r = { ...base, text: s, bold: base.bold || j % 2 === 1 };
        if (i % 2 === 1) { r.font = "Consolas"; r.size = Math.max((o.size || 21) - 1, 16); }
        if (li > 0 && first) { r.break = 1; }
        first = false;
        res.push(new TextRun(r));
      });
    });
  });
  return res;
}
const P = (text, o = {}) => new Paragraph({ children: runs(text, o), spacing: { after: o.after ?? 100, line: 276 }, alignment: o.align, keepNext: o.keepNext });
const H1 = (t) => new Paragraph({ children: [new TextRun({ text: t, font: "Calibri", size: 30, bold: true, color: AZUL })], spacing: { before: 360, after: 140 }, keepNext: true, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: AZUL, space: 2 } } });
const H2 = (t) => new Paragraph({ children: [new TextRun({ text: t, font: "Calibri", size: 25, bold: true, color: AZUL2 })], spacing: { before: 240, after: 100 }, keepNext: true });
const H3 = (t) => new Paragraph({ children: [new TextRun({ text: t, font: "Calibri", size: 22, bold: true, color: GRIS })], spacing: { before: 160, after: 80 }, keepNext: true });
const BUL = (t) => new Paragraph({ children: runs(t), numbering: { reference: "bul", level: 0 }, spacing: { after: 60, line: 276 } });
const NUM = (t) => new Paragraph({ children: runs(t), numbering: { reference: "num", level: 0 }, spacing: { after: 60, line: 276 } });
const SP = () => new Paragraph({ children: [], spacing: { after: 80 } });

const bd = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
const borders = { top: bd, bottom: bd, left: bd, right: bd };
function cell(text, w, o = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    borders,
    shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    children: [new Paragraph({ children: runs(text, { size: 19, bold: o.bold, color: o.color }), spacing: { after: 0, line: 252 } })],
  });
}
function table(headers, rows, widths) {
  const sum = widths.reduce((a, b) => a + b, 0);
  const k = W / sum;
  const ws = widths.map((x) => Math.round(x * k));
  ws[ws.length - 1] += W - ws.reduce((a, b) => a + b, 0);
  const head = new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((h, i) => cell(h, ws[i], { fill: "DCE4F2", bold: true, color: AZUL })) });
  const body = rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, ws[i], { fill: ri % 2 === 1 ? "F2F5FA" : undefined })) }));
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ws, rows: [head, ...body] });
}
function kv(rows, w1 = 3000) { // tabla de 2 columnas (clave/valor)
  const ws = [w1, W - w1];
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: ws,
    rows: rows.map((r) => new TableRow({ cantSplit: true, children: [cell(r[0], ws[0], { fill: "DCE4F2", bold: true, color: AZUL }), cell(r[1], ws[1])] })),
  });
}
function aviso(titulo, texto) {
  const b = { style: BorderStyle.SINGLE, size: 4, color: "E0B000" };
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: [W],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: W, type: WidthType.DXA },
      borders: { top: b, bottom: b, right: b, left: { style: BorderStyle.SINGLE, size: 36, color: "E0A000" } },
      shading: { fill: "FFF4D6", type: ShadingType.CLEAR, color: "auto" },
      margins: { top: 80, bottom: 80, left: 140, right: 120 },
      children: [
        new Paragraph({ children: runs(titulo, { size: 20, bold: true, color: "7A5200" }), spacing: { after: 40 } }),
        new Paragraph({ children: runs(texto, { size: 19 }), spacing: { after: 0, line: 252 } }),
      ],
    })] })],
  });
}
let figN = 0;
function fig(file, caption) {
  const buf = fs.readFileSync(path.join(DIAG_DIR, file));
  const wpx = buf.readUInt32BE(16), hpx = buf.readUInt32BE(20);
  const width = 650, height = Math.round((650 * hpx) / wpx);
  figN += 1;
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 40 }, keepNext: true, children: [new ImageRun({ type: "png", data: buf, transformation: { width, height }, altText: { title: caption, description: caption, name: file } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new TextRun({ text: `Diagrama ${figN}. ${caption}`, italics: true, color: "7F7F7F", font: "Calibri", size: 18 })] }),
  ];
}

// ---------- contenido ----------
const c = [];

// Portada
c.push(new Paragraph({ spacing: { before: 2200, after: 120 }, children: [new TextRun({ text: "DOCUMENTACIÓN DE PROCESO DE DATOS", font: "Calibri", size: 24, bold: true, color: AZUL2 })] }));
c.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: TITULO, font: "Calibri", size: 56, bold: true, color: AZUL })] }));
c.push(new Paragraph({ spacing: { after: 600 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: AZUL, space: 6 } }, children: [new TextRun({ text: "Arquitectura de modelo medallón: crudo → silver → gold", font: "Calibri", size: 26, color: GRIS })] }));
c.push(kv([
  ["Proyecto / Servicio", "BPO Chile / Tráfico (flujo `etl_trafico_chile_bpo`)"],
  ["Ruta del código", "`D:\\dev\\fractalia-data-platform\\proyectos\\chile\\bpo`"],
  ["Archivo principal", "`main_trafico.py`"],
  ["Responsable técnico", "miguel.paredes (según el registro del proceso en metadata)"],
  ["Fecha de documentación", "02/12/2026"],
  ["Versión", "1.0"],
], 3000));
c.push(new Paragraph({ children: [new PageBreak()] }));

// Resumen de avisos
c.push(H1("Avisos importantes antes de leer"));
c.push(P("Durante el análisis del código se encontraron los siguientes puntos que necesitan confirmación del desarrollador. Se detallan en las secciones indicadas."));
c.push(aviso("1. Cálculo de KPI no invocado desde el gold (" + PVD + ")",
  "El archivo `gold/carga_trafico_bpo.py` define el nombre del procedimiento `hechos.sp_calcular_kpi_trafico_bpo_gold` y el SQL `090_trafico_kpi_numerador_denominador.sql` afirma que lo llama `carga_trafico_bpo` después de las dimensiones. Sin embargo, la función `cargar()` no lo ejecuta, y no se encontró otro archivo Python del repositorio que lo invoque. Resultado: en este flujo las columnas de KPI (`atendidas`, `atend_nds`, `reitero`, etc.) no se recalculan. Ver sección 7."));
c.push(SP());
c.push(aviso("2. Programador de la ejecución diaria (" + PVD + ")",
  "El proceso se registra en metadata con herramienta de programación \"Programación de tarea\", diaria a las 11:30. El estándar del repositorio (`docs/ESTANDAR_ORQUESTACION.md`) indica que los `main` se migran a Airflow. El código no permite saber cuál de los dos está activo. Ver sección 6."));
c.push(SP());
c.push(aviso("3. Dependencia invertida entre silver y gold",
  "El silver de tráfico lee la tabla gold `hechos.tb_fact_trafico_consolidado_bpo_gold` (resultado de la corrida anterior) para completar el RUT de los números de teléfono. No es un error, pero significa que el silver no depende solo de los crudos. Ver diagrama 3."));
c.push(SP());
c.push(aviso("4. Registros de atendida que no llegan al gold",
  "De la tabla de atendidas solo se cargan al gold las filas con `MEDIA = VOICE` e `INTERACTION_TYPE = INBOUND` (llamadas) o `MEDIA = CHAT` e `INTERACTION_TYPE = INBOUND_WSP` (chat). Cualquier otra combinación no se carga en ninguna tabla final."));

c.push(new Paragraph({ children: [new PageBreak()] }));

// 1
c.push(H1("1. INFORMACIÓN GENERAL"));
c.push(kv([
  ["Código del proceso", "Se calcula en las tablas de metadata (`bd_metadata`). Nombre con el que se registra: `flujo_trafico_bpo`. Código numérico real: " + CFD],
  ["Nombre del proceso", "Flujo de Tráfico BPO Chile (reemplaza al paquete SSIS legado `CL_Proc_Trafico_01.dtsx`, proyecto 12_trafico)"],
  ["Proyecto / Servicio", "BPO Chile / Tráfico"],
  ["Área", CFD],
  ["Responsable funcional", CFD + " (el registro en metadata indica como SM a Andrea Dionicio)"],
  ["Responsable técnico", "miguel.paredes (según metadata)"],
  ["Versión", "1.0"],
  ["Fecha de documentación", "02/12/2026"],
  ["Frecuencia de ejecución", "Diaria, de lunes a domingo, 11:30 (según metadata). Ver aviso 2."],
  ["Estado", CFD + " (metadata indica fecha de inicio del servicio: 10/11/2026)"],
], 2800));

// 2
c.push(H1("2. OBJETIVO Y ALCANCE"));
c.push(P("Este proceso mantiene al día la información de tráfico del contact center de BPO Chile: llamadas atendidas entrantes y salientes, abandonadas, transferidas, cleared, cross inbound, callbacks y chats de WhatsApp."));
c.push(P("Recibe 7 archivos CSV que se publican en SharePoint (sitio ReportingFractalia, carpeta `13 SERVIDOR CHILE`). Los limpia, completa datos del cliente y del agente (RUT, segmento, DNI) y deja 8 tablas finales, una tabla consolidada y 6 dimensiones en la base `bd_chi_bpo_bpochipe`."));
c.push(P("El resultado está pensado para el informe Power BI de Tráfico (así lo indican los comentarios de los SQL `080` y `090`). Además, otros flujos del repositorio dependen de él: `main_fcr.py` incluye los pasos de tráfico, y `main_muestra_ia.py` y `main_analisis_transcripciones_openai.py` comprueban que el tráfico esté al día o esperan a que termine."));

// 3
c.push(H1("3. ARQUITECTURA Y MODELO MEDALLÓN"));
c.push(H2("3.1 Diagrama del flujo de datos"));
c.push(...fig("01_flujo_general.png", "Visión general del flujo de tráfico (origen azul, crudo naranja, silver gris, gold amarillo, insumos externos morado, consumo gris punteado)."));
c.push(P("Los archivos CSV se copian tal cual a la capa **crudo**. La capa **silver** los limpia y completa, usando además datos que cargan otros procesos (contactos, parque, Places y cartera). La capa **gold** deja las tablas finales y las dimensiones, que consume el informe Power BI."));
c.push(H2("3.2 Diagrama detallado tabla a tabla"));
c.push(...fig("02_detalle_tabla_a_tabla.png", "Detalle por bloque de información. La tabla consolidada (borde rojo) reúne cinco de las ocho tablas finales."));
c.push(P("Cada archivo CSV sigue su propio camino: crudo, silver y gold. La única división ocurre en las atendidas, que se separan en llamadas (inbound) y chat. El **consolidado** une inbound, outbound, abandonadas, chat y callback. No incluye transferencias, cleared ni cross inbound."));
c.push(H2("3.3 Dependencias externas y dependencia invertida"));
c.push(...fig("03_dependencia_invertida.png", "Insumos que carga otro proyecto (morado) y lectura del consolidado por el silver (línea punteada)."));
c.push(P("Las cuatro tablas moradas **no las carga este flujo**: deben estar al día antes de ejecutarlo. La tabla resaltada en rojo es el punto de unión entre procesos: el gold la reconstruye y el silver de la siguiente corrida la lee para encontrar números de teléfono que siempre aparecen con un único RUT."));
c.push(H2("3.4 Ramas complementarias"));
c.push(...fig("05_ramas_complementarias.png", "Places (alimenta el silver de tráfico), Previsto y TMO."));
c.push(P("Estas ramas son parte de la ejecución de `main_trafico.py`, pero cada una tiene sus propios archivos. **Places** solo se ejecuta cuando el historial no tiene la foto del día. **Previsto** y **TMO** son opcionales: si fallan, solo dejan un aviso."));
c.push(H2("3.5 Tabla resumen de capas y objetos"));
c.push(table(["Etapa", "Base de datos", "Esquema", "Tabla / archivo / objeto", "Descripción"], [
  ["Origen", "SharePoint ReportingFractalia", "Biblioteca \"Data Reporting\"", "`REPOSITORIOS DE CRUDOS/CHILE/BPOCHIPE/13 SERVIDOR CHILE/` con `ATENDIDA.csv`, `ABANDONO.csv`, `TRANSFER.csv`, `OUTBOUND.csv`, `CLEARED.csv`, `CALLBACK.csv`, `cross_inbound.csv`", "Archivos que publica el proceso `01_servidor_chile`. Separador `;`, UTF-8."],
  ["Crudo", "`bd_repositorio_crudos`", "`sharepoint`", "`tb_sharepoint_trafico_<tipo>_bronce_bpochipe` (7 tablas: atendida, abandono, transfer, outbound, cleared, callback, cross_inbound)", "Copia fiel del CSV, todo en texto."],
  ["Silver (acceso al crudo)", "`bd_chi_bpo_bpochipe`", "`silver`", "`tb_sharepoint_trafico_<tipo>_bronce_bpochipe` (foreign tables)", "Permiten al silver leer los crudos sin salir de su base."],
  ["Silver", "`bd_chi_bpo_bpochipe`", "`silver`", "`tb_trafico_<tipo>_silver` (7 tablas)", "Datos tipados y completados (RUT, segmento, DNI, servicio, tramos)."],
  ["Silver (apoyo)", "`bd_chi_bpo_bpochipe`", "`silver`", "`tb_trafico_ani_sin_rut_silver`, `tb_trafico_ani_con_rut_silver`, `tb_trafico_ani_rut_unicos_silver`, `tb_trafico_control_silver`", "Tablas de trabajo para completar el RUT y guardar el periodo usado."],
  ["Gold", "`bd_chi_bpo_bpochipe`", "`hechos`", "`tb_fact_trafico_llamadas_atendidas_inbound_bpo_gold`, `tb_fact_trafico_chat_bpo_gold`, `tb_fact_trafico_llamadas_abandonadas_bpo_gold`, `tb_fact_trafico_llamadas_transferencias_bpo_gold`, `tb_fact_trafico_llamadas_atendidas_outbound_bpo_gold`, `tb_fact_trafico_llamadas_cleared_bpo_gold`, `tb_fact_trafico_callback_bpo_gold`, `tb_fact_trafico_llamadas_cross_inbound_bpo_gold`", "Las 8 tablas finales (CL_TRAFICO del legado)."],
  ["Gold (consolidado)", "`bd_chi_bpo_bpochipe`", "`hechos`", "`tb_fact_trafico_consolidado_bpo_gold`", "Vista consolidada del legado, ahora materializada en tabla."],
  ["Gold (dimensiones)", "`bd_chi_bpo_bpochipe`", "`dimension`", "`tb_dim_trafico_<x>_bpo`, con x = servicio, segmento, cola, agente, tramo, finalizacion", "Dimensiones para Power BI. Las carga `dimension.sp_cargar_dim_trafico_bpo`."],
  ["Metadata", "`bd_metadata`", "`hechos`", "`tb_procesos`, `tb_ejecuciones` (entre otras)", "Registro de cada paso y del proceso global `flujo_trafico_bpo`."],
], [1250, 1500, 1100, 3600, 2300]));

// 4
c.push(H1("4. LINAJE Y OBJETOS DE DATOS"));
c.push(table(["Tipo", "Base de datos", "Esquema", "Objeto", "Relación o uso"], [
  ["Origen", "SharePoint", "—", "7 archivos CSV de `13 SERVIDOR CHILE`", "Cada CSV alimenta un crudo."],
  ["Intermedio", "`bd_repositorio_crudos`", "`sharepoint`", "7 tablas `tb_sharepoint_trafico_<tipo>_bronce_bpochipe`", "Foto completa del CSV (se vacía y recarga en cada corrida)."],
  ["Intermedio", "`bd_chi_bpo_bpochipe`", "`silver`", "7 tablas `tb_trafico_<tipo>_silver` y 3 tablas ANI", "El silver las vacía y recarga en cada corrida."],
  ["Entrada (otro proceso)", "`bd_chi_bpo_bpochipe`", "`hechos`", "`tb_fact_contactos_autorizados_numeros_bpo_gold`, `tb_fact_sf_ccaa_distintos_numero_cliente_bpo_gold`", "RUT por número de teléfono y marca LLAMA CCAA."],
  ["Entrada (otro proceso)", "`bd_chi_bpo_bpochipe`", "`hechos`", "`tb_fact_parque_movil_actual_bpo_gold`, `tb_fact_parque_fijo_actual_bpo_gold`", "RUT por número de teléfono."],
  ["Entrada (otro proceso)", "`bd_chi_bpo_bpochipe`", "`hechos`", "`tb_fact_places_historico_bpo_gold`", "COD_DNI y etiqueta del agente, por loginid y fecha."],
  ["Entrada (otro proceso)", "`bd_chi_bpo_bpochipe`", "`hechos`", "`tb_fact_cartera_historial_bpo_gold`", "Segmento del cliente vigente en la fecha de la llamada."],
  ["Entrada (puente)", "`bd_chi_bpo_bpochipe`", "`hechos`", "`tb_fact_trafico_consolidado_bpo_gold`", "Lo escribe el gold y lo lee el silver (dependencia invertida)."],
  ["Destino", "`bd_chi_bpo_bpochipe`", "`hechos`", "8 tablas `tb_fact_trafico_*_bpo_gold`", "Resultado final por tipo de interacción."],
  ["Destino", "`bd_chi_bpo_bpochipe`", "`hechos`", "`tb_fact_trafico_consolidado_bpo_gold`", "Consolidado de inbound, outbound, abandonadas, chat y callback."],
  ["Destino", "`bd_chi_bpo_bpochipe`", "`dimension`", "6 tablas `tb_dim_trafico_*_bpo`", "Dimensiones para Power BI."],
], [1300, 1600, 900, 3300, 2650]));
c.push(SP());
c.push(H3("Dependencias entre procesos"));
c.push(P("Todas están respaldadas por código o SQL (`main_trafico.py`, `sql/bd_chi_bpo_bpochipe/061_trafico.sql`)."));
c.push(table(["Proceso del que depende", "Qué usa tráfico", "Dónde se comprueba"], [
  ["Places (crudo, silver, gold actual e histórico)", "Historial de Places para COD_DNI y etiqueta", "Etapa E del SP del silver; pasos de Places en `main_trafico.py`"],
  ["Contactos autorizados (`gold/carga_contactos_autorizados_actual_bpo`)", "RUT por número y marca LLAMA CCAA", "Etapas D y H del SP del silver; docstring de `main_trafico.py`"],
  ["Parque móvil y fijo (`gold/carga_parque_{movil,fijo}_actual_bpo`)", "RUT por número", "Etapa D del SP del silver"],
  ["Cartera (`main_cartera.py`)", "Segmento del cliente", "Etapa F del SP del silver"],
  ["Gold de tráfico (corrida anterior)", "ANI con un único RUT", "Etapa D del SP del silver"],
  ["Personal (`hechos.tb_fact_personal_bpo_gold`)", "Lo usa Places (silver) y TMO", "Docstrings de `transformacion_places_bpo.py` y `carga_logueo_tmo_bpo.py`"],
  ["Logueo (`main_cumplimiento_logueo.py`)", "Silver de conexiones, para TMO", "Docstring de `carga_logueo_tmo_bpo.py`"],
], [3300, 2900, 3550]));

// 5
c.push(H1("5. REGLAS DE TRANSFORMACIÓN"));
c.push(P("Las reglas reales están en los procedimientos `silver.sp_transformar_trafico_silver` y `hechos.sp_cargar_tb_fact_trafico_bpo_gold` (archivo `061_trafico.sql`), no en los comentarios del Python."));
c.push(H3("Capa crudo"));
c.push(table(["N.º", "Regla"], [
  ["R01", "Se descarga el CSV desde SharePoint. Debe existir, traer todas las columnas requeridas (46 en seis archivos y 15 en `CALLBACK.csv`) y no estar vacío. Si no se cumple, la tabla destino no se toca."],
  ["R02", "El contenido se carga tal cual: todo texto, sin convertir vacíos a nulo. Los tipos y limpiezas se hacen en silver."],
  ["R03", "La tabla cruda se vacía (TRUNCATE) y se recarga completa. Esto ocurre solo después de haber leído el archivo con éxito."],
], [900, 8850]));
c.push(SP());
c.push(H3("Capa silver"));
c.push(table(["N.º", "Regla"], [
  ["R04", "**Periodo.** Se usa el indicado con `--periodo` (AAAAMM). Si no se indica, como el legado: del día 1 al 4 el mes anterior, desde el día 5 el mes actual (fecha de Chile)."],
  ["R05", "Solo se cargan registros del periodo indicado o posteriores (columna `DATE_YYYYMM`; en callback, el mes de `FECHA`)."],
  ["R06", "Si algún texto es más largo que el ancho de su columna, el proceso se detiene con un error que lista la columna y la cantidad de filas."],
  ["R07", "Fechas, horas y tiempos se convierten a su tipo (fecha, fecha-hora, entero). El tratamiento de vacíos varía por tabla: en atendida pasan a nulo y en cross inbound se conservan como texto vacío."],
  ["R08", "En atendida, un `RUT_USUARIO` sin ningún dígito (y no vacío) se reemplaza por `-`."],
  ["R09", "Se acortan campos: `LOGINID` a 8 caracteres, `STOP_ACTION` al primer carácter y `PLACE` a 8 caracteres desde la posición 7."],
  ["R10", "`EMPRESA_LOGINID` es FRACTALIA si el loginid empieza por `5103`; si no, OTROS (en callback se usa el agente)."],
  ["R11", "`SERVICIO` según `PCRC_EAC`: empieza por TRIADA → TRIADAS; RETENCION → RETENCIONES; PYMES CAR → CARTERIZADOS; PLAT USUA → USUARIOS; otro → vacío. En outbound, además, `BO EMPRESAS` → BO EMPRESAS."],
  ["R12", "En callback, `SERVICIO` es CARTERIZADOS si el tipo de cliente es `C` antes del 14/05/2024, o `Y` desde esa fecha; en otro caso, TRIADAS."],
  ["R13", "Se calculan `FECHA`, `HORA` y los tramos de 60 y 30 minutos a partir del inicio de la interacción. En atendida y cross inbound se usa el inicio del agente; en las demás, el inicio de la interacción."],
  ["R14", "**Teléfono.** Se deja solo el número nacional de 9 dígitos cuando viene con `+56` (12 caracteres), con `56` (11) o con un dígito antes del 9 (10)."],
  ["R15", "**RUT por teléfono.** Para llamadas sin RUT se busca, en este orden: contactos autorizados, otra llamada del mismo número y día con RUT, número con un único RUT en el consolidado, otra llamada del mismo número en cualquier día, parque móvil y parque fijo."],
  ["R16", "El campo `RUT` final es el `RUT_USUARIO` si lo trae; si no, el RUT encontrado por número y fecha. En callback siempre es el encontrado."],
  ["R17", "`COD_DNI` y `ETIQUETA` se toman del historial de Places por loginid (en callback, por agente) y fecha exacta."],
  ["R18", "`SEGMENTO` se toma del historial de cartera: RUT sin guion y con K reemplazada por 1, vigente en la fecha de la llamada; si no hay, vacío. `SEGMENTO_AGRUPADO`: PEQUEÑA, MEDIANA y GGEE → PYME; MICRO → MICRO; otro → vacío."],
  ["R19", "En callback, desde el 14/05/2024 el segmento depende del tipo de cliente: `Y` → CARTERIZADO, `M` → MICRO, `N` → PYME. Antes de esa fecha queda `SEGMENTO`."],
  ["R20", "`SEGMENTO_COLA`: en transfer y cleared es igual al segmento agrupado. En los demás, para TRIADAS se deduce del nombre de la cola virtual o del grupo de agentes (p. ej. `TRIADAS_NO_CARTERIZADOS` → PYME; `TRIADAS_MICRO` → MICRO). Las demás condiciones: " + PVD + "."],
  ["R21", "`LLAMA_CCAA` es SI si el número está en los contactos autorizados; si no, NO."],
  ["R22", "Las 7 silver se vacían y recargan en una sola transacción. Al final se guarda el periodo usado en `tb_trafico_control_silver`."],
], [900, 8850]));
c.push(SP());
c.push(H3("Capa gold"));
c.push(table(["N.º", "Regla"], [
  ["R23", "Si `tb_trafico_control_silver` está vacía, se detiene con el error \"no corrió el silver\"."],
  ["R24", "Si la atendida tiene filas con `MEDIA` o `INTERACTION_TYPE` nulos, se detiene (el legado fallaba en ese caso)."],
  ["R25", "Se valida que cada valor quepa en su columna destino; si no, se detiene y lista las columnas."],
  ["R26", "Para cada una de las 8 tablas: se borran las filas con fecha igual o posterior al primer día del periodo y se insertan las del silver. Todo en una sola transacción."],
  ["R27", "La atendida se divide: `VOICE / INBOUND` → llamadas inbound; `CHAT / INBOUND_WSP` → chat. Otras combinaciones no se cargan (aviso 4)."],
  ["R28", "En chat, desde el 01/12/2024: el tipo de interacción es OUTBOUND_WSP si la cola contiene `OUT`, si no INBOUND_WSP; el segmento de cola es MICRO o PYME si la cola lo indica, si no el segmento agrupado."],
  ["R29", "**Consolidado.** Se reemplaza la ventana desde el inicio del periodo con: inbound, outbound, abandonadas (USUARIOS y RETENCIONES; y TRIADAS y CARTERIZADOS solo con RUT distinto de `-`), chat y callback (opción distinta de 3). Cada fila lleva la columna `base` con su origen."],
  ["R30", "**Dimensiones.** Se cargan los valores distintos de las 8 tablas finales, solo con filas del periodo. Hay una fila por llave sin distinguir mayúsculas; si hay varias grafías se guarda la más reciente. Nunca se borra una llave."],
], [900, 8850]));

// 6
c.push(H1("6. EJECUCIÓN Y AUTOMATIZACIÓN"));
c.push(H3("Ficha general"));
c.push(kv([
  ["Tipo de ejecución", "Automática (según metadata)"],
  ["Servidor", CFD],
  ["Archivo principal", "`main_trafico.py`"],
  ["Lenguaje", "Python 3.12 (orquestación y extracción) y SQL de PostgreSQL (procedimientos almacenados)"],
  ["Programador de tareas", "\"Programación de tarea\" según metadata. " + PVD + " (aviso 2)"],
  ["Nombre de la tarea", CFD],
  ["Frecuencia y horario", "Diaria, lunes a domingo, 11:30:00 (según metadata)"],
  ["Usuario ejecutor", CFD],
  ["Parámetros", "`--periodo AAAAMM` (opcional) y `--listar` (solo muestra los pasos)"],
  ["Ruta del proyecto", "`D:\\dev\\fractalia-data-platform\\proyectos\\chile\\bpo`"],
  ["Repositorio Git", "`https://github.com/repositorio-bi-frac/fractalia-data-platform.git`"],
], 2800));

c.push(H2("6.1 Orden general de ejecución por capa"));
c.push(P("El orquestador no ejecuta por orden alfabético ni por capas rígidas: cada paso espera solo a lo que necesita. Primero decide si hay que recargar Places. Después lanza los 7 crudos (máximo 3 a la vez), luego el silver y por último el gold. Previsto y TMO no tienen dependencias y pueden arrancar desde el inicio."));
c.push(...fig("04_orden_ejecucion.png", "Orden real de ejecución de `main_trafico.py`, con la decisión de Places y las ramas opcionales."));
c.push(P("**No existe una etapa de validación entre capas.** La única compuerta es la dependencia: si un crudo falla, el silver no arranca; si el silver falla, el gold no arranca."));

c.push(H2("6.2 Matriz de ejecución"));
c.push(table(["Orden", "Capa", "Archivo / proceso", "¿Se puede ejecutar directamente?", "Depende de", "Resultado generado"], [
  ["0", "Decisión", "`resolver_places()` en `main_trafico.py`", "No (función interna)", "—", "Decide si se recarga Places"],
  ["1", "Crudo", "7 archivos `crudo/extraccion_sharepoint_trafico_<tipo>_bpo.py`", "Sí", "Nada (entre sí son independientes)", "7 tablas crudas"],
  ["1 (condicional)", "Places", "`crudo/extraccion_sharepoint_places_bpo.py`", "Sí", "Nada", "Tabla cruda de Places"],
  ["2 (condicional)", "Places", "`silver/transformacion_places_bpo.py`", "Sí", "Crudo de Places", "`tb_sharepoint_places_silver`"],
  ["3 (condicional)", "Places", "`gold/carga_places_actual_bpo.py` y `gold/carga_places_historico_bpo.py`", "Sí", "Silver de Places", "Places actual e histórico"],
  ["4", "Silver", "`silver/transformacion_trafico_bpo.py`", "Sí", "7 crudos (y gold histórico de Places si se recargó)", "7 silver + 3 de apoyo + control"],
  ["5", "Gold", "`gold/carga_trafico_bpo.py`", "Sí", "Silver de tráfico", "8 tablas, consolidado y dimensiones"],
  ["Opcional", "Previsto", "`gold/carga_previsto_bpo.py` (cascada crudo → silver → gold)", "Sí", "Nada", "`tb_fact_previsto_bpo_gold`"],
  ["Opcional", "TMO", "`gold/carga_logueo_tmo_bpo.py`", "Sí", "Silver de conexiones (la deja el flujo de logueo)", "`tb_fact_logueo_tmo_bpo_gold`"],
], [900, 900, 2600, 1300, 2000, 2050]));

c.push(H2("6.3 Análisis de los archivos Python"));
c.push(P("La columna \"Ejecutable\" se comprobó buscando `if __name__ == \"__main__\":` en cada archivo."));
c.push(table(["Archivo", "Función dentro del proceso", "Ejecutable directamente", "Llamado desde", "Orden"], [
  ["`main_trafico.py`", "Orquestador del flujo", "Sí", "Programador / manual", "Inicio"],
  ["`crudo/extraccion_sharepoint_trafico_{atendida,abandono,transfer,outbound,cleared,callback,cross_inbound}_bpo.py`", "Descargan el CSV y lo cargan al crudo", "Sí", "`main_trafico.py` y `silver/transformacion_trafico_bpo.py`", "1"],
  ["`silver/transformacion_trafico_bpo.py`", "Ejecuta el SP del silver", "Sí", "`main_trafico.py` y `gold/carga_trafico_bpo.py`", "4"],
  ["`gold/carga_trafico_bpo.py`", "Ejecuta el SP del gold y las dimensiones", "Sí", "`main_trafico.py`", "5"],
  ["`crudo/extraccion_sharepoint_places_bpo.py`, `silver/transformacion_places_bpo.py`, `gold/carga_places_actual_bpo.py`, `gold/carga_places_historico_bpo.py`", "Cadena de Places", "Sí", "`main_trafico.py` (solo si hace falta)", "1 a 3"],
  ["`gold/carga_previsto_bpo.py` (+ `silver/transformacion_previsto_bpo.py` y `crudo/extraccion_sharepoint_previsto_bpo.py`)", "Rama de previsto", "Sí", "`main_trafico.py`", "Opcional"],
  ["`gold/carga_logueo_tmo_bpo.py`", "Rama de TMO", "Sí", "`main_trafico.py` y `main_cumplimiento_logueo.py`", "Opcional"],
  ["`core/orquestacion.py`", "Motor común (pasos, dependencias, hilos, registro global)", "No (módulo auxiliar)", "`main_trafico.py`", "—"],
  ["`core/pipeline.py`", "Motor común de los crudos (registro y carga)", "No (módulo auxiliar)", "Crudos y pasos silver/gold", "—"],
  ["`config/db_connection.py`, `config/settings.py`, `config/metadata.py`", "Conexiones, variables de entorno y metadata", "No (módulos auxiliares)", "Todos los pasos", "—"],
  ["`etiquetas/comun.py`", "Constantes comunes (proceso, proyecto, CECO) y sesión de SharePoint", "No (módulo auxiliar)", "Crudos y `main_trafico.py`", "—"],
  ["`__init__.py` (de `bpo`, `crudo`, `silver` y `gold`)", "Marcan las carpetas como paquetes", "No", "—", "—"],
], [3300, 2300, 1100, 2200, 850]));

c.push(H2("6.4 Archivo orquestador"));
c.push(P("`main_trafico.py` → `main()` → `ejecutar_informe()` (en `core/orquestacion.py`). Árbol de llamadas:"));
c.push(BUL("`resolver_places()`: espera hasta 30 minutos si otro flujo está cargando Places y luego decide si hay que recargarlo (consulta `max(fecha_impacto) < CURRENT_DATE` en el historial)."));
c.push(BUL("`construir_pasos()`: arma la lista de pasos y sus dependencias (7 crudos, 4 de Places si aplica, silver, gold, previsto, TMO)."));
c.push(BUL("Ejecución por dependencias: cada paso espera solo a lo que lee; los independientes corren a la vez, con un máximo de 3 hilos (`MAX_HILOS = 3`)."));
c.push(BUL("Registro del proceso global `flujo_trafico_bpo` en metadata, con una ejecución por corrida."));
c.push(BUL("`salir()`: código de salida 0 si todo salió bien y 1 si algún paso falló."));
c.push(P("**Si un paso falla:** si es obligatorio, se cancela el flujo; no arranca ningún paso nuevo y los que ya estaban corriendo terminan (para no dejar una tabla a medias). Si es opcional (Previsto y TMO), solo se deja un aviso y el flujo continúa."));
c.push(P("El límite de 3 hilos existe porque el usuario de PostgreSQL permite 10 conexiones y cada paso abre cerca de 2; con los 7 crudos a la vez se llegó a agotar el límite (10/11/2026, el crudo de outbound quedó vacío a mitad de carga)."));

c.push(H2("6.5 Ejecución automática"));
c.push(table(["Orden", "Componente", "Acción", "Condición para continuar"], [
  ["1", "Programador de tareas", "A las 11:30 lanza `python -m proyectos.chile.bpo.main_trafico` (el comando exacto configurado: " + CFD + ")", "Según programación (todos los días)"],
  ["2", "`main_trafico.py`", "Registra el inicio del proceso global y decide lo de Places", "Siempre"],
  ["3", "7 crudos", "Descargan y cargan los CSV (3 a la vez)", "Siempre; cada uno es independiente"],
  ["4", "Places (4 pasos)", "Recarga el historial de Places", "Solo si el historial no tiene la foto de hoy"],
  ["5", "Silver de tráfico", "Ejecuta el SP del silver", "Solo si los 7 crudos terminaron bien (y Places, si se recargó)"],
  ["6", "Gold de tráfico", "Ejecuta el SP del gold y las dimensiones", "Solo si el silver terminó bien"],
  ["7", "Previsto y TMO", "Cargan sus tablas", "Sin dependencias; si fallan solo avisan"],
  ["8", "`main_trafico.py`", "Cierra el registro global y devuelve código 0 o 1", "Siempre"],
], [700, 1900, 4100, 3050]));

c.push(H2("6.6 Ejecución manual del proceso completo"));
c.push(P("Basta con lanzar el archivo principal, desde la raíz del repositorio (`D:\\dev\\fractalia-data-platform`). El orquestador ejecuta por dentro todos los pasos y respeta las dependencias."));
c.push(BUL("Corrida normal: `python -m proyectos.chile.bpo.main_trafico`"));
c.push(BUL("Forzar el periodo: `python -m proyectos.chile.bpo.main_trafico --periodo 202610`"));
c.push(BUL("Ver los pasos y dependencias sin ejecutar nada ni conectarse a la base: `python -m proyectos.chile.bpo.main_trafico --listar`"));

c.push(H2("6.7 Ejecución manual por capa"));
c.push(table(["Capa", "¿Puede ejecutarse por separado?", "Archivo / comando", "Requisito previo"], [
  ["Crudo", "Sí, cada archivo por separado", "`python -m proyectos.chile.bpo.crudo.extraccion_sharepoint_trafico_<tipo>_bpo`", "Credenciales de SharePoint, acceso a `bd_repositorio_crudos` y el CSV publicado"],
  ["Silver", "Sí", "`python -m proyectos.chile.bpo.silver.transformacion_trafico_bpo [--periodo AAAAMM] [--sin-dependencias]`\nSin `--sin-dependencias` ejecuta antes los 7 crudos.", "Crudos cargados y los insumos externos al día"],
  ["Gold", "Sí", "`python -m proyectos.chile.bpo.gold.carga_trafico_bpo [--periodo AAAAMM] [--sin-dependencias]`\nSin `--sin-dependencias` ejecuta antes el silver y los 7 crudos.", "Silver cargado (el SP exige que exista el periodo en la tabla de control)"],
  ["Places", "Sí", "`python -m proyectos.chile.bpo.gold.carga_places_historico_bpo`", "Personal al día (lo usa el silver de Places)"],
  ["Previsto", "Sí", "`python -m proyectos.chile.bpo.gold.carga_previsto_bpo`", "CSV del previsto en `15 PORTAL COMERCIAL`"],
  ["TMO", "Sí", "`python -m proyectos.chile.bpo.gold.carga_logueo_tmo_bpo`", "Silver de conexiones de logueo al día"],
], [1000, 1700, 4350, 2700]));
c.push(P("Nota: al lanzar el silver o el gold con dependencias, la cascada **no** recarga Places. Eso solo lo hace `main_trafico.py`.", { after: 60 }));

c.push(H2("6.8 Orden obligatorio y dependencias"));
c.push(table(["Orden", "Por qué", "Prueba en el código"], [
  ["Crudo → silver", "El silver lee los 7 crudos a través de foreign tables", "El SP del silver hace `FROM silver.tb_sharepoint_trafico_<tipo>_bronce_bpochipe`"],
  ["Silver → gold", "El gold lee las 7 silver y el periodo guardado", "El SP del gold lee `silver.tb_trafico_*_silver` y `silver.tb_trafico_control_silver`; si está vacía, falla"],
  ["Places histórico → silver", "El silver toma COD_DNI y etiqueta del historial de Places por fecha exacta", "Etapa E del SP; en `main_trafico.py` el silver espera a `gold:carga_places_historico_bpo` cuando se recarga"],
  ["Insumos externos → silver", "Contactos, parque y cartera completan RUT, segmento y LLAMA CCAA", "Etapas D, F y H del SP. No los carga este flujo"],
], [2000, 3700, 4050]));
c.push(P("**Son independientes entre sí:** los 7 crudos; la rama Previsto; la rama TMO. Las cargas silver y gold no se pueden saltar ni invertir."));

c.push(H2("6.9 Reejecución parcial"));
c.push(table(["Fallo en", "¿Desde dónde reejecutar?", "Consideración"], [
  ["Un crudo (antes de truncar)", "Ese crudo y después silver y gold", "Si falla la lectura del CSV, la tabla cruda queda intacta."],
  ["Un crudo (durante la carga)", "Ese crudo y después silver y gold", "La tabla ya se vació: puede quedar vacía o incompleta hasta que se reejecute."],
  ["Silver", "Silver (`--sin-dependencias` si los crudos están bien) y después gold", "Corre en una transacción: ante un error las silver conservan la carga anterior."],
  ["Gold (tablas finales y consolidado)", "Gold con `--sin-dependencias`", "El borrado y la carga se revierten juntos. Reejecutar no duplica."],
  ["Gold (dimensiones)", "Gold con `--sin-dependencias`", "Las tablas finales ya se confirmaron; las dimensiones se cargan en una transacción aparte (upsert), así que repetir es inocuo."],
  ["Places", "Cadena de Places, o `main_trafico.py` completo", "El histórico reemplaza solo la foto de hoy; los días anteriores no se tocan."],
  ["Previsto o TMO", "Esa rama sola", "No afectan a la carga de tráfico."],
], [2300, 3000, 4450]));

c.push(H2("6.10 Comandos de ejecución"));
c.push(table(["Para", "Comando"], [
  ["Flujo completo", "`python -m proyectos.chile.bpo.main_trafico`"],
  ["Flujo con periodo", "`python -m proyectos.chile.bpo.main_trafico --periodo AAAAMM`"],
  ["Solo listar pasos", "`python -m proyectos.chile.bpo.main_trafico --listar`"],
  ["Silver con crudos", "`python -m proyectos.chile.bpo.silver.transformacion_trafico_bpo [--periodo AAAAMM]`"],
  ["Silver sin crudos", "`python -m proyectos.chile.bpo.silver.transformacion_trafico_bpo --sin-dependencias`"],
  ["Gold en cascada", "`python -m proyectos.chile.bpo.gold.carga_trafico_bpo [--periodo AAAAMM]`"],
  ["Gold solo", "`python -m proyectos.chile.bpo.gold.carga_trafico_bpo --sin-dependencias`"],
  ["Ruta del intérprete de Python", CFD],
], [2600, 7150]));

c.push(H2("6.11 Variables y configuraciones necesarias"));
c.push(P("Solo se indican los nombres; los valores están en el archivo `.env` real (modelo en `.env.example`)."));
c.push(table(["Configuración", "Uso", "Obligatoria"], [
  ["`PG_CENTRAL_HOST`, `PG_CENTRAL_PORT`, `PG_CENTRAL_USER`, `PG_CENTRAL_PASSWORD`", "Conexión al servidor PostgreSQL central", "Sí"],
  ["`PG_CRUDOS_DB`", "Base de los crudos (`bd_repositorio_crudos`)", "Sí"],
  ["`PG_METADATA_DB`", "Base de metadata (`bd_metadata`)", "Sí"],
  ["`SHAREPOINT_REPORTING_TENANT_ID`, `SHAREPOINT_REPORTING_CLIENT_ID`, `SHAREPOINT_REPORTING_CLIENT_SECRET`, `SHAREPOINT_REPORTING_SITE_URL`", "Acceso a SharePoint (Microsoft Graph) para leer los CSV", "Sí"],
], [5200, 3700, 850]));
c.push(SP());
c.push(P("**Otros requisitos (no son variables):**", { after: 60 }));
c.push(BUL("Dependencias de Python instaladas (`requirements.txt`)."));
c.push(BUL("Acceso de red al servidor PostgreSQL: el código menciona la **VPN de Madrid** como causa típica de fallo."));
c.push(BUL("Objetos creados en la base `bd_chi_bpo_bpochipe`: procedimientos y tablas de `061_trafico.sql`, `080_dimensiones_trafico.sql` y `090_trafico_kpi_numerador_denominador.sql`; foreign tables hacia `bd_repositorio_crudos`."));
c.push(BUL("Insumos cargados antes: contactos autorizados, parque móvil y fijo, historial de cartera."));
c.push(BUL("Los 7 CSV publicados en `13 SERVIDOR CHILE`."));
c.push(BUL("Límite de 10 conexiones del usuario de PostgreSQL (por eso el máximo de 3 pasos a la vez)."));

c.push(H2("6.12 Resultado esperado por etapa"));
c.push(table(["Capa / etapa", "Resultado esperado"], [
  ["Orquestador (inicio)", "`=== trafico_bpo: <N> pasos | hasta 3 a la vez ===`. Antes imprime `Places: esta viejo, se recarga.` o `Places: al dia, no se recarga.`"],
  ["Cada crudo", "`OK: <n> filas cargadas en sharepoint.tb_sharepoint_trafico_<tipo>_bronce_bpochipe`. En metadata, una ejecución OK del proceso `crudo_sharepoint_trafico_<tipo>`."],
  ["Silver", "`OK: <n> filas en las 7 silver de trafico (periodo=<AAAAMM>)`. En metadata, ejecución OK de `silver_trafico`."],
  ["Gold", "`OK: periodo >= <AAAAMM>: <total> filas en las 8 tablas finales (<detalle por tabla>) y <n> en el consolidado`. En metadata, ejecución OK de `gold_trafico`."],
  ["Orquestador (fin correcto)", "`=== trafico_bpo: OK -- <resumen> ===`, proceso global `flujo_trafico_bpo` en estado OK y código de salida 0."],
  ["Orquestador (con error)", "`ERROR: <mensaje>` y `=== trafico_bpo: CANCELADO -- <n> OK, <n> con error, <n> sin iniciar ===`; proceso global en ERROR y código de salida 1."],
], [2400, 7350]));

// 7
c.push(H1("7. VALIDACIÓN Y MONITOREO"));
c.push(table(["Validación", "Cómo se comprueba", "Resultado esperado"], [
  ["El CSV existe en SharePoint", "`extraer()` de cada crudo", "Si falta: error `No existe en Reporting: <ruta>` y la tabla cruda queda intacta"],
  ["El CSV trae las columnas requeridas", "Compara con la lista de columnas requeridas (46 o 15)", "Si faltan: error y no se trunca"],
  ["El CSV no está vacío", "Cuenta filas antes de truncar", "Si está vacío: error y no se trunca"],
  ["Ancho de columnas en silver", "El SP revisa los textos antes de cargar", "Sin excesos; si hay, error con la lista"],
  ["Silver ejecutado antes del gold", "El SP del gold lee `tb_trafico_control_silver`", "Con una fila; si está vacía, error"],
  ["Atendida con tipo de interacción", "El SP del gold cuenta nulos en `MEDIA` e `INTERACTION_TYPE`", "Cero"],
  ["Valores caben en el gold", "El SP del gold revisa los anchos de destino", "Sin excesos"],
  ["Cantidad de registros", "Cada paso guarda las filas leídas e insertadas en metadata", "Silver y gold con filas del periodo"],
  ["Periodo usado", "Se guarda en `silver.tb_trafico_control_silver` y en las observaciones de metadata", "Periodo esperado (R04)"],
  ["Estado de la corrida", "Proceso `flujo_trafico_bpo` en `bd_metadata` (estado, pasos OK, fallidos y sin iniciar)", "OK"],
  ["Logs", "Salida de consola de cada paso, mostrada completa al terminar el paso", "Mensajes de 6.12"],
  ["Alertas", "No se encontró ninguna alerta automática en este flujo (el comentario del SQL indica que la alerta a Power Automate del legado no se migró)", "No aplica"],
], [2600, 3900, 3250]));
c.push(H2("Validaciones recomendadas (propuesta, no existen hoy)"));
c.push(BUL("Confirmar con el desarrollador si `hechos.sp_calcular_kpi_trafico_bpo_gold` debe ejecutarse después del gold (aviso 1) y, si es así, añadirlo al flujo."));
c.push(BUL("Comparar el número de filas del CSV con las del crudo y del silver."));
c.push(BUL("Comprobar que la fecha máxima de las tablas finales corresponde al día esperado."));
c.push(BUL("Enviar una alerta (correo o mensaje) cuando el proceso global termine en ERROR."));

// 8
c.push(H1("8. ERRORES Y RECUPERACIÓN"));
c.push(table(["Problema", "Posible causa", "Acción"], [
  ["`No existe en Reporting: <ruta>`", "El CSV no está publicado en `13 SERVIDOR CHILE`", "Verificar la publicación del archivo. La tabla cruda no se tocó. Reejecutar el crudo."],
  ["`faltan las columnas [...]`", "Cambió el encabezado del CSV", "Revisar el archivo con el área que lo publica. Reejecutar el crudo."],
  ["`... no trae filas -- no se trunca la tabla destino`", "El CSV está vacío", "Esperar a que se republique y reejecutar."],
  ["Error de autenticación con SharePoint", "Credenciales `SHAREPOINT_REPORTING_*` incorrectas o vencidas", "Renovar las credenciales en el `.env` o en Airflow."],
  ["`too many connections for role`", "Más de 10 conexiones del usuario de PostgreSQL", "Verificar que no hay otros procesos en paralelo. El flujo ya limita a 3 pasos."],
  ["Timeout o falla de conexión a PostgreSQL", "Sin VPN de Madrid o sin acceso de red", "Conectar la VPN y reejecutar."],
  ["`valores que exceden el ancho de la columna temporal: ...`", "Un texto del CSV es más largo que la columna", "Revisar la columna indicada en el mensaje. Corregir la fuente o el ancho."],
  ["Falla al convertir un tipo (fecha o número)", "Formato inesperado en el CSV", "Revisar el CSV. El silver conserva la carga anterior."],
  ["`silver.tb_trafico_control_silver vacia (no corrio el silver)`", "Se lanzó el gold sin silver", "Ejecutar el silver y luego el gold (no usar `--sin-dependencias`)."],
  ["`... filas de ATENDIDA con MEDIA o INTERACTION_TYPE nulos`", "El CSV trae filas sin esos campos", "Corregir la fuente y reejecutar desde el crudo de atendida."],
  ["`valores que no caben en la columna destino: ...`", "Un valor excede el tamaño de una columna del gold", "Revisar las columnas listadas."],
  ["RUT, segmento, DNI o LLAMA CCAA vacíos", "Los insumos externos no estaban al día (contactos, parque, Places, cartera)", "Ejecutar los flujos de esos insumos y reejecutar el silver y el gold."],
  ["`AVISO: Places: siguen corriendo despues de 30 min`", "Otro flujo tardó más de 30 minutos con Places", "El flujo continúa sin recargar Places: el COD_DNI del día puede quedar vacío. Recargar Places y reejecutar silver y gold."],
  ["Aviso de Previsto o TMO", "Falla de su rama opcional", "Reejecutar esa rama sola. No afecta al tráfico."],
], [3000, 3000, 3750]));
c.push(H2("Reejecución del proceso"));
c.push(P("**Se puede repetir sin duplicar información.** Lo que hace cada capa al reejecutar:"));
c.push(table(["Capa", "Mecanismo", "Efecto al repetir"], [
  ["Crudo", "TRUNCATE y recarga completa", "Queda la foto actual del CSV"],
  ["Silver", "TRUNCATE y recarga de las 7 tablas, en una transacción", "Queda la carga del periodo indicado o posteriores"],
  ["Gold (8 tablas)", "DELETE de las filas desde el inicio del periodo e INSERT, en una transacción", "No duplica; lo anterior al periodo no se toca"],
  ["Consolidado", "DELETE de la ventana del periodo e INSERT", "No duplica"],
  ["Dimensiones", "Upsert (nunca borra)", "No duplica"],
  ["Places histórico", "DELETE de la foto de hoy e INSERT", "Reemplaza solo la foto del día"],
  ["Previsto", "Carga acumulativa (llaves faltantes hasta hoy; reemplaza las fechas futuras)", "No modifica lo existente hasta hoy"],
  ["TMO", "DELETE e INSERT desde la primera fecha de la silver", "Recarga completa; repetir es inocuo"],
], [1900, 4600, 3250]));
c.push(P("No requiere limpieza manual previa. Si se cambia el periodo hacia atrás, el silver solo trae desde ese periodo, y el gold solo reemplaza desde ese periodo."));

// 9
c.push(H1("9. CONTROL Y RESPONSABLES"));
c.push(H3("Responsables"));
c.push(table(["Rol", "Responsable"], [
  ["Funcional", CFD + " (metadata registra como SM a Andrea Dionicio)"],
  ["Técnico", "miguel.paredes (según metadata)"],
  ["DBA", CFD],
  ["Infraestructura", CFD],
], [3000, 6750]));
c.push(SP());
c.push(H3("Control de cambios"));
c.push(table(["Versión", "Fecha", "Descripción", "Autor"], [
  ["1.0", "02/12/2026", "Documentación inicial", CFD],
], [1000, 1500, 4500, 2750]));
c.push(SP());
c.push(H3("Referencias técnicas"));
c.push(table(["Referencia", "Detalle"], [
  ["Repositorio", "`https://github.com/repositorio-bi-frac/fractalia-data-platform.git`"],
  ["Script principal", "`proyectos/chile/bpo/main_trafico.py`"],
  ["Procedimientos almacenados", "`silver.sp_transformar_trafico_silver`, `hechos.sp_cargar_tb_fact_trafico_bpo_gold`, `hechos.sp_reconstruir_tb_fact_trafico_consolidado_bpo_gold`, `dimension.sp_cargar_dim_trafico_bpo`, `hechos.sp_calcular_kpi_trafico_bpo_gold` (ver aviso 1)"],
  ["SQL", "`sql/bd_chi_bpo_bpochipe/061_trafico.sql`, `080_dimensiones_trafico.sql`, `090_trafico_kpi_numerador_denominador.sql`"],
  ["Configuración", "`.env.example`, `config/settings.py`"],
  ["Documentación adicional", "`docs/ESTANDAR_ORQUESTACION.md`, `docs/validacion_catalogo_trafico_chile_bpo.md`"],
  ["Diagramas editables", "Carpeta `diagramas` junto a este documento (archivos `.mmd` y `.png`) y Anexo A"],
], [2600, 7150]));

// Anexo
c.push(new Paragraph({ children: [new PageBreak()] }));
c.push(H1("ANEXO A. CÓDIGO MERMAID DE LOS DIAGRAMAS"));
c.push(P("Se pueden editar en https://mermaid.live y volver a exportar."));
const nombres = [
  ["01_flujo_general.mmd", "Diagrama 1. Visión general"],
  ["02_detalle_tabla_a_tabla.mmd", "Diagrama 2. Detalle tabla a tabla"],
  ["03_dependencia_invertida.mmd", "Diagrama 3. Dependencias externas e invertida"],
  ["05_ramas_complementarias.mmd", "Diagrama 4. Ramas complementarias"],
  ["04_orden_ejecucion.mmd", "Diagrama 5. Orden de ejecución"],
];
for (const [f, t] of nombres) {
  c.push(H3(t + " (`" + f + "`)"));
  const lines = fs.readFileSync(path.join(DIAG_DIR, f), "utf8").split(/\r?\n/);
  for (const ln of lines) c.push(new Paragraph({ spacing: { after: 0, line: 220 }, children: [new TextRun({ text: ln === "" ? " " : ln, font: "Consolas", size: 14 })] }));
  c.push(SP());
}

// ---------- documento ----------
const doc = new Document({
  creator: "Documentación de procesos",
  title: "Documentación del proceso " + TITULO,
  styles: { default: { document: { run: { font: "Calibri", size: 21 } } } },
  numbering: { config: [
    { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
    { reference: "num", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 } } },
    footers: { default: new Footer({ children: [new Paragraph({
      tabStops: [{ type: "right", position: W }],
      border: { top: { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF", space: 4 } },
      children: [
        new TextRun({ text: TITULO, font: "Calibri", size: 17, color: "7F7F7F" }),
        new TextRun({ text: "\tPágina ", font: "Calibri", size: 17, color: "7F7F7F" }),
        new TextRun({ children: [PageNumber.CURRENT], font: "Calibri", size: 17, color: "7F7F7F" }),
        new TextRun({ text: " de ", font: "Calibri", size: 17, color: "7F7F7F" }),
        new TextRun({ children: [PageNumber.TOTAL_PAGES], font: "Calibri", size: 17, color: "7F7F7F" }),
      ] })] }) },
    children: c,
  }],
});

fs.mkdirSync(OUT_DIR, { recursive: true });
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT_DOC, b); console.log("OK", OUT_DOC, b.length); });
