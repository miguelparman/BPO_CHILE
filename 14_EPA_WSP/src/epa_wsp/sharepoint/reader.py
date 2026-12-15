"""CsvReader: descarga un CSV de SharePoint y lo parsea con pandas.

Formato que publica 01_servidor_chile (csv.writer de Python): separador ';',
comillas '"' minimas, UTF-8 con BOM, primera fila = nombres de columna.
Todo se lee como texto (dtype=str) sin convertir celdas vacias a NaN: la
tipificacion la hace transformacion/transformer.py columna a columna, segun
el esquema de la tabla destino.
"""

from __future__ import annotations

import csv
import io
import logging

import pandas as pd
from pandas.errors import ParserError

logger = logging.getLogger("epa_wsp")

from sharepoint.client import SharePointClient


class CsvReader:
    def __init__(self, client: SharePointClient, drive_id: str, folder_path: str) -> None:
        self._client = client
        self._drive_id = drive_id
        self._folder_path = folder_path.strip("/")
        self._cache: dict[str, pd.DataFrame] = {}

    def read_csv(self, nombre_archivo: str) -> pd.DataFrame:
        """Devuelve el CSV como DataFrame de strings. Se descarga una sola vez
        por corrida (la alerta y el traslado EPA_ISN leen el mismo ENCUESTA.csv)."""
        if nombre_archivo not in self._cache:
            contenido = self._client.download_file(self._drive_id, f"{self._folder_path}/{nombre_archivo}")
            self._cache[nombre_archivo] = self._parsear(nombre_archivo, contenido)
        return self._cache[nombre_archivo]

    @staticmethod
    def _parsear(nombre_archivo: str, contenido: bytes) -> pd.DataFrame:
        """Lectura estricta; si el CSV trae lineas corruptas (campos de mas por
        escrituras cortadas en el origen, 01_servidor_chile) se relee omitiendo
        solo esas lineas y se deja constancia en el log."""
        opciones = dict(sep=";", quotechar='"', dtype=str, keep_default_na=False, encoding="utf-8-sig")
        try:
            return pd.read_csv(io.BytesIO(contenido), **opciones)
        except ParserError as exc:
            logger.warning("%s: CSV con lineas corruptas (%s); se relee omitiendolas.", nombre_archivo, exc)

        filas = list(csv.reader(io.StringIO(contenido.decode("utf-8-sig"), newline=""), delimiter=";", quotechar='"'))
        columnas = filas[0]
        validas = [f for f in filas[1:] if len(f) <= len(columnas)]
        omitidas = [f[0] if f else "?" for f in filas[1:] if len(f) > len(columnas)]
        validas = [f + [""] * (len(columnas) - len(f)) for f in validas]
        df = pd.DataFrame(validas, columns=columnas, dtype=str)
        logger.warning(
            "%s: %d linea(s) corrupta(s) omitida(s) (primer campo/id: %s). Regenerar el CSV en el origen.",
            nombre_archivo, len(omitidas), ", ".join(omitidas),
        )
        return df
