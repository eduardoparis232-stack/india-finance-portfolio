# Evidencia para los casos empresariales

Fecha de consulta: 1 de diciembre de 2026.

## Bancos indios

`india_bank_gnpa.csv` recoge cierres del 31 de marzo de 2024, 2025 y 2026, con una observación por banco y ejercicio. La ratio GNPA divide el saldo bruto de activos improductivos entre los anticipos brutos de la entidad. Las dos series usan cuentas individuales del banco, que incluyen las sucursales en el extranjero. Se excluyen las filiales. India identifica el domicilio de la entidad.

Los saldos están en crore de rupias. Un crore son diez millones de rupias. Las cifras de ICICI proceden de cuentas expresadas en millones y se dividen por diez. La precisión del denominador de HDFC de marzo de 2026 es de 100 crore, ya que el banco publicó el dato en miles de millones de rupias. El campo de precisión permite presentar los saldos sin añadir decimales ficticios. El numerador y la ratio publicada de HDFC sí se conservan con dos decimales.

Para HDFC, la nota 10 de los estados individuales registra la clasificación de activos y los saldos de cierre. Para ICICI, la nota 18 presenta el saldo final de anticipos improductivos y del total de anticipos brutos. La tabla de ratios de esa misma nota proporciona los porcentajes. Los seis cocientes calculados a partir de los saldos reproducen las seis ratios publicadas al redondear a dos decimales. El CSV conserva el enlace a cada cifra.

El comunicado de resultados de ICICI presenta también una medida sobre activos de clientes que incluye sustitutos del crédito, por ejemplo bonos. La presentación de resultados de marzo de 2026 comunica una morosidad del 1,40 %. Las cuentas individuales publican 1,44 % sobre anticipos brutos en esa fecha. La definición de las cuentas individuales se mantiene en los tres ejercicios. [Resultados de ICICI de marzo de 2026](https://www.icici.bank.in/about-us/news-room/2026/performance-review-quarter-ended-march-31-2026) · [Informe anual de ICICI, nota 18](https://www.sec.gov/Archives/edgar/data/1103838/000095010326011004/dp250272_ex9901.pdf#page=199)

La ratio mide un saldo acumulado de cartera. Publica el nivel y la evolución de morosidad. Los datos no identifican por sí solos tasas de nuevos impagos, la calidad de modelos concretos, colectivos protegidos ni causas de la variación.

## Backtesting público de Santander

`santander_cr9_2025.csv` reproduce cifras agregadas de la **tabla 56 CR9 AIRB del informe Pilar 3 del Grupo Santander** para 2025. Corresponden al perímetro prudencial consolidado de las dos subclases IRB indicadas. España es el domicilio de la matriz. El informe no facilita un desglose español o indio para estas filas.

La tabla original alterna totales por tramo y subtramos. Se eligieron los 12 tramos menores que cubren de 0 % a menos de 100 % sin solaparse en cada clase. Se excluyó la fila de PD del 100 % porque los deudores ya estaban en incumplimiento. Los números de deudores y de impagos son recuentos, aunque la cabecera genérica del informe también menciona euros. Las tasas se expresan directamente en puntos porcentuales, por ejemplo, 0,13 significa 0,13 %.

`observed_default_pct` es el porcentaje divulgado de impagos. Se reproduce en cada una de las 24 filas como 100 × impagos / deudores, redondeado a dos decimales. `average_pd_pct` conserva la columna g, la media de PD de deudores. `exposure_weighted_pd_pct` conserva la columna f, ponderada por exposición. `historical_annual_default_pct` conserva la columna h, el promedio histórico. Para comparar con el recuento individual de impagos, se calcula una media de g ponderada por el número de deudores. Una media ponderada por saldo requeriría las exposiciones de cada intervalo.

| Clase según el informe | Deudores en los tramos seleccionados | Impagos | Observado | PD media ponderada por recuentos |
|---|---:|---:|---:|---:|
| Retail – Memo – Sec nonSME | 2.069.261 | 13.004 | 0,6284 % | 1,4039 % |
| Retail – Memo – Other – nonSME | 7.974.424 | 154.446 | 1,9368 % | 2,9561 % |

La segunda clase muestra 4.682 impagos entre 610.549 deudores en el tramo del 0,10 % a menos del 0,15 %. El informe publica 0,77 % observado y 0,13 % de PD media. Ese contraste invita a revisar la composición de una cartera, la ventana temporal y la calibración a lo largo del ciclo. Una observación anual agregada no acredita por sí sola un sesgo por sexo, causalidad o un incumplimiento regulatorio. No deben sumarse las dos clases para presentar clientes únicos del grupo ni utilizarse sus recuentos como si fueran solicitantes individuales para entrenar un modelo. [Tabla 56, primera clase](https://www.santander.com/content/dam/santander-com/en/documentos/otra-informacion-relevante/2026/02/hr-2026-02-25-2025-pillar-3-disclosures-report-en.pdf#page=159) · [Segunda clase](https://www.santander.com/content/dam/santander-com/en/documentos/otra-informacion-relevante/2026/02/hr-2026-02-25-2025-pillar-3-disclosures-report-en.pdf#page=160)

## Proveedores

`risk_vendors.csv` contiene ocho capacidades declaradas por cuatro empresas con actividad en los dos mercados. Las fuentes permiten identificar productos de información, análisis de extractos, informes de crédito y metodología de rating. Cada fila incluye mercado, producto, fuente y fecha de consulta. La presencia en el mapa no implica relación con HDFC, ICICI, Santander u OFECOME ni una validación independiente de rendimiento.
