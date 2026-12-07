# Equivalencia SSIS ↔ Python — `CL_Proc_Carga_Places.dtsx`

## Matriz de componentes

| SSIS | Python | Notas |
|---|---|---|
| Connection Manager `162.CL_DATA` (OLE DB, 172.17.0.162, usuario `mparedes`) | `config.DbSettings` + `db.py` (pyodbc) | Password DPAPI no reutilizable → `DB_*` en `.env` |
| Connection Manager `Places` (Excel, ruta física) | `sharepoint/` (Microsoft Graph) | Ruta: `REPOSITORIOS DE CRUDOS/CHILE/BPOCHIPE/05 CARTERA/Place utilizados.xlsx` en ReportingFractalia |
| Variable `User::Fecha_Actual` (`yyyy-mm-dd` de `GETDATE()`) | `HistoricoLoader(hoy=date.today)` | Se enlaza como `DT_DATE` → `datetime.date` |
| `Log Inicio` | `logs_proceso.LogsProceso.inicio` | T-SQL literal |
| `TRUNCA TABLA` | `carga/loader.py` (`SQL_TRUNCATE`) | T-SQL literal |
| `CARGA TABLA` — Origen de Excel (`Hoja1$`, HDR=YES, 7 × `DT_WSTR(255)`) | `extraccion/extractor.py` | Celdas no texto → NULL (como ACE sin IMEX), **salvo `id` entero → texto** (desviación aprobada 2026-12-07: 6 places con ID numérico se perdían; `TBL_PLACES` pasa de 203 a 209) |
| `CARGA TABLA` — Conversión de datos (6 × `DT_STR(n)` cp1252, `FailComponent`) | `validacion/validator.py` + `transformacion/transformer.py` | id 8, Etiqueta 30, plataforma 30, RUT 50, Asesor 100, DNI 15. `Correo Electronico` no se convierte ni se carga |
| `CARGA TABLA` — Destino OLE DB `[dbo].[TBL_PLACES]` (fast load) | `carga/loader.py` (`executemany` + `fast_executemany`) | `Fecha Ingeso Empresa` / `Fecha Baja Empresa` sin mapear → NULL hasta `LIMPIA TABLA` |
| `LIMPIA TABLA` | `carga/loader.py` (`SQL_LIMPIA`) | T-SQL literal |
| `ELIMINA FECHA ACTUAL TABLA` + `CARGA TABLA` (histórico) | `carga/historico.py` | T-SQL literal, parámetro `Fecha_Actual` |
| `Log Fin` | `logs_proceso.LogsProceso.fin` | Solo si todo lo anterior terminó bien |
| Precedence Constraints (Success) | `pipeline.py` | Una etapa que falla detiene las siguientes |

## Tipos de datos

Excel Source: todas las columnas `DT_WSTR(255)`. Conversión: `DT_STR` code page 1252 con `FailComponent` en error y truncamiento → el validador detiene el proceso antes de tocar la tabla si un valor excede el ancho o tiene caracteres fuera de cp1252. Destino: columnas `str` (ID 8, Etiqueta 30, Plataforma 30, Rut 50, Asesor 100, DNI 15, fechas 8). Histórico: `Fecha Impacto` recibe `Fecha_Actual` (`DT_DATE`).

## Diferencias deliberadas

1. **Transacciones.** SSIS ejecuta cada tarea por separado; si el Data Flow falla, `TBL_PLACES` queda vacía. Aquí `TRUNCATE + INSERT + LIMPIA TABLA` van en una transacción (rollback completo si algo falla) y `DELETE + INSERT` del histórico en otra. Ante una corrida exitosa el resultado es idéntico.
2. **Validación previa.** Antes de cualquier escritura se revisan los puntos `FailComponent` (SSIS falla a mitad de la carga, con la tabla ya truncada).
3. **Conexiones.** Si SQL Server o Graph no responden tras 3 reintentos cada 5 min, no se ejecuta nada (SSIS fallaría a mitad del flujo).
4. **Fuente del Excel.** Ruta física → Microsoft Graph.
5. **`LIMPIA TABLA`: una sola fila de personal por persona (2026-11-03, a pedido del usuario).** `TBL_PERSONAL_CONSOLIDADO` puede
   traer filas repetidas y no se modifica. Dos cambios en el `ROW_NUMBER` del `UPDATE` (`mappings.DESEMPATE_PERSONAL` y
   `PARTITION BY CAST(DNI AS INT)`); son lo único distinto del T-SQL del .dtsx y el test de equivalencia lo contempla:
   - *Desempate:* dos filas del mismo `(DNI, Periodo)` (reingresos, p. ej. DNI 74224906, periodo 202610) dejaban la elegida
     al azar; ahora gana la de `[Fecha Ingreso a la Empresa]` más reciente.
   - *Ceros a la izquierda:* un mismo DNI aparece con distinto relleno (`02674760` / `002674760`) y el `JOIN` compara por
     `CAST(... AS INT)`; se obtenían 205 filas para 203 Places (51030017 y 51030082) y el `UPDATE` tomaba una al azar.
   - *Prueba (solo lectura, datos de 2026-11-03):* con el cambio el cruce da 203 filas y ninguna combinación
     `(ID, ingreso, baja)` distinta de las que daba antes. No se reejecutó el paquete.

## Comportamientos del original que se mantienen tal cual

- DNI sin coincidencia en `TBL_PERSONAL_CONSOLIDADO` queda NULL.
- `CAST(DNI AS INT)` falla si algún DNI no es numérico.
- Sin fecha de baja, `Fecha Baja Empresa` = fecha de hoy.
- Si el proceso falla no hay `Log Fin`: la fila de `LOGS_PROCESOS` queda en `exec...`.

## Evidencia (2026-10-29)

- `tests/`: 54 pruebas (unitarias y equivalencia estructural con el .dtsx) en verde.
- `python -m tools.equivalencia simular` vs foto SSIS: `TBL_PLACES` 203 filas idénticas en ID, Etiqueta, Plataforma, Rut y Asesor.
- Carga real y foto posterior: `TBL_PLACES` (203 filas, 8 columnas) y `TBL_HISTORICO_PLACES` (286 282 filas, 9 columnas) idénticas fila a fila a las de SSIS (`evidencias/reporte_ssis_vs_python.md`).

## Desviación: `Fecha Baja Empresa` (aprobada 2026-12-07)

`LIMPIA TABLA` solo trae la `[Fecha de Baja]` de `TBL_PERSONAL_CONSOLIDADO`. Queda **NULL** si el personal no tiene baja, si el place no cruza con personal, o si
`Fecha Ingreso a la Empresa` es posterior a `Fecha de Baja` (reingreso). El `.dtsx` original rellenaba con la fecha de hoy (`GETDATE()`) en esos casos.
Se recalculó todo `TBL_HISTORICO_PLACES` con la misma regla (cruce por DNI como número, último período). Constantes: `BAJA_NUEVA` / `BAJA_DTSX` en `mappings.py`.
