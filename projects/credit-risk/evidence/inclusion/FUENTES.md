# Inclusión financiera · fuentes y reproducción

## Titularidad de cuenta y crédito formal

El fichero `findex_ind_esp.csv` recoge porcentajes ponderados de personas de 15 años o más en India y España. Incluye las olas 2011, 2014, 2017, 2021 y 2024 de Global Findex 2025 y los 13 desgloses publicados como series independientes. La fuente de cada observación es la API del Banco Mundial, base 28. El metadato de las consultas recuperadas indica una actualización el 6 de octubre de 2025. La verificación se realizó el 1 de diciembre de 2026.

- `account.t.d` mide la tenencia, individual o compartida, de una cuenta en una institución financiera o el uso personal de una cuenta de dinero móvil en el último año.
- `fin22a.22a1.22g.d` mide el porcentaje que en los últimos 12 meses declaró obtener crédito de una institución financiera, utilizar una tarjeta de crédito o tomar crédito a través de un proveedor de dinero móvil. La descripción larga del Banco Mundial incluye la tarjeta aunque el título corto de la API la omite.
- El denominador de cada celda es la población de su propio grupo. Los percentiles de renta se definen en el interior de cada país. Las categorías de ambos países pueden representar niveles de renta absolutos distintos.
- Se preservan las celdas vacías de la serie oficial. La encuesta abreviada en la mayoría de países de renta alta explica la ausencia de crédito en España en 2024. Las dos series de residencia solo tienen valores para 2024 dentro de esta selección. `not_reported` se conserva en las comparaciones de periodos o grupos.
- Los desgloses son marginales. Una observación de mujeres y otra de hogares del 40 % más pobre no identifican la intersección de ambos grupos. El extracto carece de errores estándar y tamaños muestrales desglosados. Las brechas son descriptivas y no miden causalidad, solvencia, impago ni discriminación de un modelo.

La muestra cerrada consta de 260 celdas y contiene 169 valores. Los identificadores y las respuestas de las dos consultas constan en `findex_api_snapshot.json`. Es una serialización local del contenido JSON de la API. Sus bytes pueden diferir del formato HTTP de la misma respuesta. El CSV usa 0–100 para `value_pct` y una celda vacía para datos ausentes.

```bash
python extract_findex.py
python extract_findex.py --refresh
```

La primera orden reconstruye el CSV sin red. La segunda actualiza los datos y la instantánea desde los servicios públicos del Banco Mundial. Requiere Python 3.9 o posterior y biblioteca estándar.

**Fuentes.** Leora Klapper, Dorothe Singer, Laura Starita y Alexandra Norris. *The Global Findex Database 2025: Connectivity and Financial Inclusion in the Digital Economy*. World Bank. 2025. La base está publicada bajo CC BY 4.0. Este subconjunto filtra dos países y dos indicadores y transforma la estructura para análisis. [Catálogo y licencia](https://datacatalog.worldbank.org/search/dataset/0039935/global-financial-inclusion-global-findex-database) · [Descargas oficiales](https://www.worldbank.org/en/publication/globalfindex/download-data) · [CSV completo](https://thedocs.worldbank.org/en/doc/be6615202d1f08a25855c8ac2d615122-0050012025/related/GlobalFindexDatabase2025.csv) · [Definición oficial del crédito](https://api.worldbank.org/v2/source/28/indicator/fin22a.22a1.22g.d?format=json) · [Informe, recuadro 3.2.1](https://openknowledge.worldbank.org/bitstreams/9288bdc5-7a9b-42de-a47c-3746fd68f22a/download#page=190) · [España, datos impresos](https://thedocs.worldbank.org/en/doc/be6615202d1f08a25855c8ac2d615122-0050012025/related/Little-Data-Book-2025-Web.pdf#page=146).

## Calendario de pago del microcrédito en Calcuta

`kolkata_table3.csv` transcribe las columnas 1–3 de la tabla 3, página 2212, de Field, Pande, Papp y Rigol (2013). Se incluyen los seis coeficientes publicados con sus errores estándar agrupados por grupo de préstamo. Los datos se expresan como proporciones en una escala 0–1. `itt_difference` admite diferencias negativas. La tasa de control es la observada para cada desenlace y se repite en ambos paneles.

Entre marzo y diciembre de 2007, Village Financial Services formó 169 grupos de cinco mujeres en barrios de renta baja de Calcuta. Tras aprobar el crédito, asignó aleatoriamente 85 grupos al inicio de pagos a dos semanas y 84 a un periodo de carencia de dos meses. Los 845 préstamos eran de responsabilidad individual. Cada desenlace registra si faltaba devolver parte del préstamo a las 8, 24 o 52 semanas de su **último vencimiento contractual**.

El panel A estima por MCO con efectos fijos de estrato. El panel B añade los controles del apéndice y efectos fijos del agente de crédito. Los errores estándar se agrupan en los 169 grupos de asignación. Sumar el efecto ajustado a la media de control no identifica la media bruta del grupo de carencia. La muestra incluye únicamente mujeres ya aprobadas por la entidad. La comparación informa sobre el efecto del contrato para esa muestra y está desvinculada de los individuos encuestados por Findex.

```bash
python summarise_kolkata.py
```

El resultado `kolkata_intervals.csv` expresa efectos e intervalos en puntos porcentuales. Cada intervalo se calcula con el cuantil 97,5 % de una normal estándar y el error agrupado publicado. Se parte de valores redondeados de la tabla y los intervalos son individuales por horizonte. La reproducción de estos intervalos no implica haber vuelto a estimar la regresión con los microdatos.

El catálogo de AEA muestra `Grace-Period-Data.dta` y `Table-3--Default.do`. La vía oficial de descarga de OpenICPSR solicitó identificación. La fuente pública alternativa enlazada por RePEc no suministró un archivo verificable en esta sesión. Los ficheros individuales del estudio se distribuyen conforme a su licencia y a las condiciones del repositorio. Esta carpeta contiene las cifras de la publicación y un cálculo propio.

**Fuentes.** Erica Field, Rohini Pande, John Papp y Natalia Rigol. *Does the Classic Microfinance Model Discourage Entrepreneurship among the Poor? Experimental Evidence from India*. American Economic Review 103(6), 2196–2226. 2013. [Artículo y materiales](https://doi.org/10.1257/aer.103.6.2196) · [Tabla publicada en copia de los autores](https://bpb-us-w2.wpmucdn.com/campuspress.yale.edu/dist/7/2986/files/2019/06/AER-2013_Classic-Microfinance-Model_Field-Papp-Rigol-Pande.pdf#page=17) · [Paquete de replicación v1](https://doi.org/10.3886/E112672V1) · [Microdatos, DOI del fichero](https://doi.org/10.3886/E112672V1-91860) · [Orientación sobre licencias de AEA](https://aeadataeditor.github.io/aea-de-guidance/FAQ.html).
